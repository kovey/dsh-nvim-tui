--- dsh_tui.popup_core: shared popup plumbing (buffer locks, footers,
--- centering) + the generic float family (approval / questions / picker).
local S = require('dsh_tui.state')
local I = require('dsh_tui.input')
local P = {}

-- ===========================================================================
-- user-questions timeout (dsh 0.3.0-rc.3): two host paths share one countdown.
-- Blocking `timeout.id` arrives via `watchTimeout` (`{remainingMs}` then
-- `{held:true}` once held): the float ticks from the deadline and `h` asks the
-- runner to call `holdTimeout`. Timed `wait: {callId, timed:true}` arrives via
-- `attachWait` with `mode = 'timed'`: the open stream holds a host claim (the
-- deadline is paused), `h` keeps the claim and stops the countdown, and the
-- countdown reaching 0 must tell the runner (`dsh-questions-timeout-expired`)
-- to release the claim — a blocking countdown at 0 never notifies. Without a
-- timeout state the question float is exactly the pre-rc.3 one (no extra row,
-- no `[h]` hint, no key).
-- ===========================================================================
local qTimer = nil

local function uv_now()
  return (vim.uv or vim.loop).now()
end

local function stop_q_timer()
  if qTimer == nil then return end
  local handle = qTimer
  qTimer = nil
  pcall(function() handle:stop() end)
  pcall(function() handle:close() end)
end

local function format_countdown(ms)
  local secs = math.max(0, math.ceil(ms / 1000))
  return string.format('%d:%02d', math.floor(secs / 60), secs % 60)
end

--- Start (or restart) the 250ms tick that keeps the visible countdown honest.
--- Timer callbacks run in the fast context: the redraw is scheduled.
local function start_q_timer(st)
  stop_q_timer()
  local uv = vim.uv or vim.loop
  local timer = uv.new_timer()
  if timer == nil then return end
  qTimer = timer
  timer:start(250, 250, vim.schedule_wrap(function()
    if qTimer ~= timer then
      pcall(function() timer:stop() end)
      pcall(function() timer:close() end)
      return
    end
    local active = S.float.kind == 'questions' and S.float.state == st
    local t = active and st.timeout or nil
    if t == nil or t.held or t.deadline == nil then
      stop_q_timer()
      return
    end
    local left = t.deadline - uv.now()
    if left <= 0 then
      t.remainingMs = 0
      stop_q_timer()
      -- timed wait: the countdown reaching 0 releases the attach claim (the
      -- runner aborts the attachWait stream so the host deadline fires and
      -- silently closes the float). Blocking timeout.id stays a local 0:00
      -- until the host closes the request — it never notifies the runner.
      if t.mode == 'timed' then
        t.expired = true
        if not t.expiredSent then
          t.expiredSent = true
          if S.channel then vim.rpcnotify(S.channel, 'dsh-questions-timeout-expired') end
        end
      end
    else
      t.remainingMs = left
    end
    P.redraw_questions()
  end))
end

local function question_remaining_ms(st)
  local t = st and st.timeout
  if t == nil or t.held then return nil end
  if t.deadline ~= nil then
    local left = t.deadline - uv_now()
    if left < 0 then left = 0 end
    t.remainingMs = left
    return left
  end
  return t.remainingMs
end

--- The countdown row: `超时倒计时: 1:05`, `已保持（不会超时）` after a hold, or
--- `等待超时…` while an expired timed wait's released claim settles on the
--- host (never a lingering `0:00` row).
local function question_timeout_line(st)
  local t = st and st.timeout
  if t == nil then return nil end
  if t.held then return '已保持（不会超时）' end
  if t.expired then return '等待超时…' end
  local ms = question_remaining_ms(st)
  if ms == nil then return nil end
  return '超时倒计时: ' .. format_countdown(ms)
end

--- Edit keys a read-only surface must silence (normal-mode entries plus the
--- in-place editors: join, case toggles, increments, insert-at-position).
local EDIT_KEYS = {
  'i', 'a', 'o', 'O', 'I', 'A', 'r', 'R', 's', 'S', 'c', 'C', 'd', 'D',
  'x', 'X', 'p', 'P', '<Insert>', ':', 'J', '~', 'g~', 'gu', 'gU', 'gi', 'gI',
  '<C-a>', '<C-x>',
}

--- Jumplist / buffer-swap keys a float must silence: nvim COPYs the focused
--- window's jumplist into a new float, so a bare <C-o>/<C-i> inside a popup
--- jumps the FLOAT into another buffer — the popup's content is replaced,
--- its buffer-local keys stop applying, and a second <C-o> can even fire the
--- input buffer's panel-toggle mapping. <C-^> swaps the alternate buffer the
--- same way. These keys are ALWAYS Nop'd on popups.
local JUMP_KEYS = { '<C-o>', '<C-i>', '<C-^>' }

--- Nop the jumplist/buffer-swap keys on a buffer (see JUMP_KEYS).
function P.lock_jump_keys(buf)
  for _, k in ipairs(JUMP_KEYS) do
    vim.keymap.set('n', k, '<Nop>', { buffer = buf })
  end
end

--- Interactive popups are read-only: lock the buffer and Nop the edit keys so
--- an accidental i/x/dd can neither change the content nor raise a raw E21.
--- (Buffers re-rendered by the API toggle 'modifiable' around set_lines.)
function P.lock_popup_buffer(buf)
  vim.bo[buf].modifiable = false
  for _, k in ipairs(EDIT_KEYS) do
    vim.keymap.set('n', k, '<Nop>', { buffer = buf })
  end
  P.lock_jump_keys(buf)
end

--- Display-only buffers (chat / reasoning) are written by the renderer through
--- the API, so they MUST stay modifiable — but the user must never edit them:
--- Nop the edit keys without touching 'modifiable'.
function P.lock_display_keys(buf)
  for _, k in ipairs(EDIT_KEYS) do
    vim.keymap.set('n', k, '<Nop>', { buffer = buf })
  end
end

--- Every popup opens centered on the editor (a shared formula so no window
--- drifts to a corner): vertically mid-screen (slightly above center) and
--- horizontally centered, clamped to the top-left when space is short.
function P.centered_row(height)
  return math.max(0, math.floor((vim.o.lines - height) / 2) - 2)
end

function P.centered_col(width)
  return math.max(0, math.floor((vim.o.columns - width) / 2))
end

-- ===========================================================================
-- Popup footer: the operation hints for popups. nvim >= 0.10 embeds them
-- INTO the popup's bottom border via the native `footer` config (like the
-- title in the top border) — no detached bar, no extra row, and the float
-- stays self-contained on terminal resize. Older nvim gets the legacy
-- 1-row floating bar below the window.
-- ===========================================================================
function P.detach_footer()
  if S.footer.win and vim.api.nvim_win_is_valid(S.footer.win) then
    pcall(vim.api.nvim_win_close, S.footer.win, true)
  end
  S.footer.win = nil
  S.footer.buf = nil
  S.footer.mainWin = nil
end

--- Attach (or update) the hint footer on `mainWin`: hints live in the bottom
--- border (left-aligned, like the title in the top border) on nvim >= 0.10.
function P.attach_footer(mainWin, text)
  P.detach_footer()
  if not (mainWin and vim.api.nvim_win_is_valid(mainWin)) then return end
  if vim.fn.has('nvim-0.10') == 1 then
    local ok = pcall(vim.api.nvim_win_set_config, mainWin, {
      footer = text,
      footer_pos = 'left',
    })
    if ok then
      S.footer.win = nil
      S.footer.buf = nil
      S.footer.mainWin = mainWin
      return
    end
  end
  -- Legacy detached bar (nvim < 0.10, or set_config footer unsupported):
  -- 1 footer row + 2 border rows must fit below the window's top row.
  local cfg = vim.api.nvim_win_get_config(mainWin)
  local height = cfg.height
  local avail = vim.o.lines - 3
  if height > avail then
    height = math.max(1, avail)
    vim.api.nvim_win_set_height(mainWin, height)
  end
  local row = math.max(0, math.min(cfg.row, vim.o.lines - height - 3))
  if row ~= cfg.row then
    vim.api.nvim_win_set_config(mainWin, {
      relative = 'editor', anchor = 'NW', row = row, col = cfg.col, width = cfg.width, height = height,
    })
  end
  local width = cfg.width
  local buf = vim.api.nvim_create_buf(false, true)
  vim.bo[buf].buftype = 'nofile'
  vim.bo[buf].bufhidden = 'wipe'
  vim.bo[buf].swapfile = false
  local pad = math.max(0, width - vim.fn.strdisplaywidth(text))
  vim.api.nvim_buf_set_lines(buf, 0, -1, false, { text .. string.rep(' ', pad) })
  vim.bo[buf].modifiable = false
  local win = vim.api.nvim_open_win(buf, false, {
    relative = 'editor',
    anchor = 'NW',
    row = row + height + 2,
    col = cfg.col,
    width = width,
    height = 1,
    border = 'none',
    style = 'minimal',
    zindex = (cfg.zindex or 50) + 1,
    focusable = false,
  })
  vim.wo[win].winhighlight = 'Normal:DshTuiStatus,NormalNC:DshTuiStatus'
  S.footer.win = win
  S.footer.buf = buf
  S.footer.mainWin = mainWin
end








function P.close_float(notify_replaced)
  -- A float being REPLACED (open_float over an existing one) settles the
  -- runner's pending promise with a cancel — otherwise the displaced
  -- approval/questions/picker would hang its turn forever.
  if notify_replaced and S.float.kind and S.channel then
    if S.float.kind == 'approval' then
      vim.rpcnotify(S.channel, 'dsh-approval-decided', 'n')
    elseif S.float.kind == 'questions' then
      vim.rpcnotify(S.channel, 'dsh-questions-cancelled')
    elseif S.float.kind == 'picker' then
      vim.rpcnotify(S.channel, 'dsh-picker-cancelled')
    end
  end
  P.detach_footer()
  stop_q_timer()
  if S.float.win and vim.api.nvim_win_is_valid(S.float.win) then
    pcall(vim.api.nvim_win_close, S.float.win, true)
  end
  S.float.win = nil
  S.float.buf = nil
  S.float.kind = nil
  S.float.state = nil
  I.focus()
end

-- Rows a line occupies in a float of `width` cells (CJK glyphs count 2
-- cells; an empty line still takes one row). Floats do not auto-grow, so the
-- window height must be computed from the WRAPPED layout — sizing by the raw
-- line count clipped the bottom rows (the key hints) whenever a tool reason
-- or option description wrapped.
function P.line_rows(line, width)
  return math.max(1, math.ceil(vim.fn.strdisplaywidth(line) / width))
end

-- Total visual height of `lines` wrapped at `width`, clamped to a sane
-- window size and to the editor, so the float always fits on screen.
function P.float_height(lines, width)
  local h = 0
  for _, l in ipairs(lines) do
    h = h + P.line_rows(l, width)
  end
  local cap = math.min(24, math.max(3, vim.o.lines - 2))
  return math.max(3, math.min(cap, h))
end

function P.open_float(lines, opts)
  P.close_float(true)
  local buf = vim.api.nvim_create_buf(false, true)
  vim.bo[buf].buftype = 'nofile'
  vim.bo[buf].bufhidden = 'wipe'
  vim.bo[buf].swapfile = false
  vim.api.nvim_buf_set_lines(buf, 0, -1, false, lines)
  local width = math.max(40, math.min(opts.maxWidth or 100, opts.width or 64))
  local height = P.float_height(lines, width)
  local cfg = {
    relative = 'editor',
    row = P.centered_row(height),
    col = P.centered_col(width),
    width = width,
    height = height,
    border = 'rounded',
    style = 'minimal',
  }
  if vim.fn.has('nvim-0.9') == 1 and type(opts.title) == 'string' and opts.title ~= '' then
    cfg.title = ' ' .. opts.title .. ' '
    cfg.title_pos = 'center'
  end
  local win = vim.api.nvim_open_win(buf, true, cfg)
  vim.wo[win].cursorline = true
  vim.wo[win].number = false
  vim.wo[win].signcolumn = 'no'
  vim.cmd('stopinsert') -- interactive float: normal-mode keys must work
  P.lock_popup_buffer(buf) -- read-only: i/x/dd must not edit or raise E21
  S.float.win = win
  S.float.buf = buf
  return buf, win
end

function P.float_key(buf, key, cmd)
  vim.api.nvim_buf_set_keymap(buf, 'n', key, '<Cmd>lua ' .. cmd .. '<CR>', { noremap = true })
end

--- Format raw tool arguments for the approval float. Args are model-authored
--- JSON, so a bad payload must never throw: fall back to the raw text. Pretty
--- printing matters here — the user is deciding on the exact command/path.
local function approval_arg_lines(raw)
  local text = tostring(raw or '')
  if text == '' then return {} end
  local pretty = text
  local ok, decoded = pcall(vim.json.decode, text)
  if ok and type(decoded) == 'table' then
    local ok2, inspected = pcall(vim.inspect, decoded, { newline = '\n', indent = '  ' })
    if ok2 and type(inspected) == 'string' then pretty = inspected end
  end
  local out = {}
  for _, line in ipairs(vim.split(pretty, '\n', { plain = true })) do
    out[#out + 1] = '  ' .. line
    if #out >= 24 then
      out[#out + 1] = '  …'
      break
    end
  end
  return out
end

--- Split a reason into buffer-safe lines. `reason` is model-authored text and
--- may carry CRLF/LF/CR, but nvim_buf_set_lines REJECTS any entry containing
--- a newline ("item contains newlines") — a single joined `说明: <reason>`
--- line therefore aborted the whole float. Multi-line text becomes real
--- buffer lines: the first keeps the `说明: ` prefix, continuations are
--- indented under it, and a pathological reason is capped at the same
--- 24 lines as the args section so the decision keys stay on screen.
--- Empty/blank reason renders as `说明: 无`.
local APPROVAL_REASON_MAX_LINES = 24

local function approval_reason_lines(reason)
  local text = tostring(reason or ''):gsub('\r\n', '\n'):gsub('\r', '\n')
  if text:match('^%s*$') then return { '说明: 无' } end
  local parts = vim.split(text, '\n', { plain = true })
  -- A trailing newline is common and must not become an indent-only line.
  while #parts > 1 and parts[#parts]:match('^%s*$') do table.remove(parts) end
  local out = {}
  for i, part in ipairs(parts) do
    out[#out + 1] = (i == 1 and '说明: ' or '      ') .. part
    if #out >= APPROVAL_REASON_MAX_LINES then
      out[#out + 1] = '      …'
      break
    end
  end
  return out
end

--- Approval request (from approval/request). entry: {toolName, reason, args}.
--- `reason` is already localized by the runner (displayReason when the host
--- supplies one); `args` is the exact tool call recorded by the feed.
function P.show_approval(entry)
  local lines = {
    '工具: ' .. tostring(entry.toolName or '?'),
  }
  for _, line in ipairs(approval_reason_lines(entry.reason)) do table.insert(lines, line) end
  local argLines = approval_arg_lines(entry.args)
  if #argLines > 0 then
    table.insert(lines, '')
    table.insert(lines, '参数:')
    for _, line in ipairs(argLines) do table.insert(lines, line) end
  end
  table.insert(lines, '')
  -- A previous approval float is already settled in the Node queue: closing
  -- it with close_float(true) would emit dsh-approval-decided('n') and settle
  -- the NEW head (the request we are about to show). Drop it silently.
  if S.float.kind == 'approval' then P.close_float(false) end
  local width = math.max(40, math.min(84, vim.o.columns - 4))
  local buf = P.open_float(lines, { width = width, title = '⚠ 审批请求' })
  S.float.kind = 'approval'
  P.attach_footer(S.float.win, '[y] 允许一次  [a] 自动允许后续  [n] 拒绝  [Esc] 拒绝  [j/k] 滚动')
  P.float_key(buf, 'y', 'require("dsh_tui").approval_decide("y")')
  P.float_key(buf, 'a', 'require("dsh_tui").approval_decide("always")')
  P.float_key(buf, 'n', 'require("dsh_tui").approval_decide("n")')
  P.float_key(buf, '<Esc>', 'require("dsh_tui").approval_decide("n")')
end

function P.approval_decide(value)
  if S.float.kind ~= 'approval' then
    return
  end
  P.close_float()
  if S.channel then
    vim.rpcnotify(S.channel, 'dsh-approval-decided', value)
  end
end

--- Close an open approval float without emitting dsh-approval-decided.
--- The Node side calls this when the request is aborted/settled
--- programmatically; sending a decision there would settle the NEXT queue
--- head, not the one being closed.
function P.approval_close_silent()
  if S.float.kind == 'approval' then P.close_float(false) end
end

--- User questions. questions: { {id, question, detail, header, options: {{label, description}}, multiSelect} }.
--- timeout (optional, rc.3): { remainingMs = <ms>, held = <bool>, canHold = <bool> }.
function P.show_questions(questions, timeout)
  local qs = {}
  for _, q in ipairs(questions or {}) do
    local opts = {}
    for _, o in ipairs(q.options or {}) do
      table.insert(opts, { label = tostring(o.label), description = o.description })
    end
    table.insert(qs, {
      id = tostring(q.id),
      question = tostring(q.question),
      detail = q.detail,
      header = q.header,
      options = opts,
      multiSelect = q.multiSelect == true,
    })
  end
  P.open_float({ '…' }, { width = 80, title = '用户提问' })
  S.float.kind = 'questions'
  S.float.state = { questions = qs, qIdx = 1, optIdx = 1, selected = {}, custom = {}, optRows = {} }
  if type(timeout) == 'table' then P.questions_set_timeout(timeout) end
  P.redraw_questions()
  local function install()
    local buf = S.float.buf
    if not buf then
      return
    end
    P.float_key(buf, 'j', 'require("dsh_tui").question_move(1)')
    P.float_key(buf, 'k', 'require("dsh_tui").question_move(-1)')
    P.float_key(buf, '<Space>', 'require("dsh_tui").question_toggle()')
    P.float_key(buf, '<CR>', 'require("dsh_tui").question_advance()')
    P.float_key(buf, '<C-e>', 'require("dsh_tui").question_custom()')
    P.float_key(buf, '<Esc>', 'require("dsh_tui").questions_cancel()')
    if S.float.state and S.float.state.timeout ~= nil and S.float.state.timeout.canHold then
      P.float_key(buf, 'h', 'require("dsh_tui").questions_hold()')
    end
  end
  install()
end

--- rc.3 timeout update pushed by the runner (`questions_set_timeout`): the
--- initial state may arrive with `show_questions` or later from
--- `watchTimeout` frames (`{ remainingMs }` then `{ held: true }`) / the first
--- `attachWait` frame (`{ remainingMs, mode = 'timed' }`). No question float
--- open → ignored (a stale push must never resurrect a closed float).
function P.questions_set_timeout(timeout)
  if S.float.kind ~= 'questions' or S.float.state == nil then return end
  if type(timeout) ~= 'table' then return end
  local st = S.float.state
  local prev = st.timeout or {}
  local t = {
    held = timeout.held == true,
    canHold = timeout.canHold == true or prev.canHold == true,
    mode = timeout.mode or prev.mode,
  }
  if t.held then
    stop_q_timer()
  elseif type(timeout.remainingMs) == 'number' then
    local ms = math.max(0, timeout.remainingMs)
    t.remainingMs = ms
    t.deadline = uv_now() + ms
    start_q_timer(st)
  elseif prev.deadline ~= nil then
    t.remainingMs = prev.remainingMs
    t.deadline = prev.deadline
    start_q_timer(st)
  end
  st.timeout = t
  if S.float.buf and t.canHold then
    P.float_key(S.float.buf, 'h', 'require("dsh_tui").questions_hold()')
  end
  P.redraw_questions()
end

--- `h` in the question float: ask the runner to hold. Blocking `timeout.id`
--- holds by calling `holdTimeout` (the float only switches to 已保持 once the
--- host confirms); timed `wait` holds by keeping the attach claim open and
--- answers `{held:true}` locally. An expired countdown has nothing to hold.
function P.questions_hold()
  if S.float.kind ~= 'questions' or S.float.state == nil then return end
  local t = S.float.state.timeout
  if t == nil or t.held or t.expired or not t.canHold then return end
  if S.channel then
    vim.rpcnotify(S.channel, 'dsh-questions-hold')
  end
end

function P.redraw_questions()
  local st = S.float.state
  if not st or S.float.kind ~= 'questions' then
    return
  end
  st.custom = st.custom or {}
  local q = st.questions[st.qIdx]
  if not q then
    P.questions_confirm()
    return
  end
  local lines = {}
  local timeoutLine = question_timeout_line(st)
  if timeoutLine then
    table.insert(lines, timeoutLine)
  end
  if q.header then
    table.insert(lines, q.header)
  end
  table.insert(lines, 'Q' .. st.qIdx .. '/' .. #st.questions .. ': ' .. q.question)
  if q.detail then
    table.insert(lines, q.detail)
  end
  local custom = st.custom[q.id]
  if type(custom) == 'string' and custom ~= '' then
    table.insert(lines, '自定义: ' .. custom)
  end
  table.insert(lines, '')
  local optRows = {}
  for i, o in ipairs(q.options) do
    local mark = st.selected[q.id] and st.selected[q.id][o.label] and '●' or '○'
    table.insert(lines, (i == st.optIdx and '▸ ' or '  ') .. mark .. ' ' .. o.label)
    table.insert(optRows, #lines)
    if o.description then
      table.insert(lines, '    ' .. tostring(o.description))
    end
  end
  if #q.options == 0 then
    table.insert(lines, '（无选项，回车继续）')
  end
  local nextLabel = (st.qIdx == #st.questions and '确认' or '下一题')
  local timeoutHint = ''
  if st.timeout and st.timeout.canHold and not st.timeout.held and not st.timeout.expired then
    timeoutHint = '  [h] 保持'
  end
  local footerText = q.multiSelect and ('[Space] 选择  [j/k] 移动  [Enter] ' .. nextLabel ..
    '  [C-e] 自定义  [Esc] 取消' .. timeoutHint)
    or ('[j/k] 选择  [Enter] ' .. nextLabel .. '  [C-e] 自定义  [Esc] 取消' .. timeoutHint)

  vim.bo[S.float.buf].modifiable = true -- popup buffers are locked otherwise
  vim.api.nvim_buf_set_lines(S.float.buf, 0, -1, false, lines)
  vim.bo[S.float.buf].modifiable = false
  -- The float was created with a one-line placeholder: grow/shrink it to the
  -- question's real wrapped height, or the options and the key-hint footer
  -- stay clipped below the window (no visible hints).
  local fwin = S.float.win
  if fwin and vim.api.nvim_win_is_valid(fwin) then
    local cfg = vim.api.nvim_win_get_config(fwin)
    local height = P.float_height(lines, cfg.width)
    if cfg.height ~= height then
      vim.api.nvim_win_set_config(fwin, {
        relative = cfg.relative,
        row = P.centered_row(height),
        col = cfg.col,
        width = cfg.width,
        height = height,
      })
    end
  end
  st.optRows = optRows
  P.attach_footer(S.float.win, footerText)
  if #optRows > 0 then
    vim.api.nvim_win_set_cursor(S.float.win, { optRows[st.optIdx], 0 })
  end
end

function P.question_move(dir)
  local st = S.float.state
  local q = st.questions[st.qIdx]
  if #q.options == 0 then
    return
  end
  st.optIdx = math.max(1, math.min(#q.options, st.optIdx + dir))
  P.redraw_questions()
end

function P.question_toggle()
  local st = S.float.state
  local q = st.questions[st.qIdx]
  if not q.multiSelect or #q.options == 0 then
    return
  end
  local o = q.options[st.optIdx]
  st.selected[q.id] = st.selected[q.id] or {}
  if st.selected[q.id][o.label] then
    st.selected[q.id][o.label] = nil
  else
    st.selected[q.id][o.label] = true
  end
  P.redraw_questions()
end

--- <C-e>: type a free-text answer (the host's `custom` field). Plan review's
--- "Keep planning + feedback" and ask_user_question's "Other" both need it;
--- the option list alone cannot express them.
function P.question_custom()
  local st = S.float.state
  if not st or S.float.kind ~= 'questions' then return end
  local q = st.questions[st.qIdx]
  if not q then return end
  local current = st.custom[q.id] or ''
  vim.ui.input({ prompt = '自定义回答: ', default = current }, function(input)
    if input == nil then return end
    vim.schedule(function()
      st.custom[q.id] = tostring(input)
      P.redraw_questions()
    end)
  end)
end

function P.question_advance()
  local st = S.float.state
  local q = st.questions[st.qIdx]
  if not q.multiSelect and #q.options > 0 then
    local o = q.options[st.optIdx]
    st.selected[q.id] = { [o.label] = true }
  end
  if st.qIdx < #st.questions then
    st.qIdx = st.qIdx + 1
    st.optIdx = 1
    P.redraw_questions()
  else
    P.questions_confirm()
  end
end

function P.questions_confirm()
  local st = S.float.state
  st.custom = st.custom or {}
  local answers = {}
  for _, q in ipairs(st.questions) do
    local selected = {}
    for _, o in ipairs(q.options) do
      if st.selected[q.id] and st.selected[q.id][o.label] then
        table.insert(selected, o.label)
      end
    end
    if #selected == 0 and #q.options > 0 and not q.multiSelect then
      table.insert(selected, q.options[1].label)
    end
    local entry = { id = q.id, selected = selected }
    local custom = st.custom[q.id]
    if type(custom) == 'string' and custom ~= '' then entry.custom = custom end
    table.insert(answers, entry)
  end
  P.close_float()
  if S.channel then
    vim.rpcnotify(S.channel, 'dsh-questions-answered', answers)
  end
end

function P.questions_cancel()
  P.close_float()
  if S.channel then
    vim.rpcnotify(S.channel, 'dsh-questions-cancelled')
  end
end

--- Close an open questions float WITHOUT emitting dsh-questions-answered /
--- dsh-questions-cancelled. The Node side calls this when a request is
--- aborted programmatically (rc.3 deadline expiry / caller signal): either
--- notify would settle the NEXT queue head instead, and without it the float
--- sat frozen at `0:00` until the user pressed Esc.
function P.questions_close_silent()
  if S.float.kind == 'questions' then P.close_float(false) end
end

--- Generic picker. items: { {label, value, active} }.
--- Plain buffer: every entry is a REAL line, so nvim's own navigation keys
--- (j/k, G, gg, C-d/C-u) work exactly as in any buffer — G lands on the hint
--- row, and Enter clamps it to the last entry. The hint is the last line,
--- flush with the window bottom because the height fits the content.
local PICKER_HINT = '[j/k] 移动  [Enter] 选择  [Esc] 取消'

--- Picker rows are REAL buffer lines, and nvim_buf_set_lines rejects any line
--- carrying CR/LF ("'replacement string' item contains newlines"). A subagent
--- label is often its whole multi-line task prompt, which used to raise inside
--- show_picker *before* the float opened — the runner then settled the picker
--- with null, so /subagents silently showed nothing. Fold CR/LF/TAB runs into
--- one space so every label is renderable; an empty label stays an empty line.
local function single_line_label(label)
  return (tostring(label):gsub('[\r\n\t]+', ' '))
end

function P.show_picker(title, items)
  P.close_float()
  local values = {}
  local lines = {}
  local activeRow = 1
  for _, it in ipairs(items or {}) do
    if type(it) == 'table' and type(it.label) == 'string' then
      lines[#lines + 1] = single_line_label(it.label)
      values[#values + 1] = it.value
      if it.active then activeRow = #lines end
    end
  end
  if #lines == 0 then lines = { '（无选项）' } end
  -- Adaptive width: fit the longest row (CJK counts 2 cells), clamped to the
  -- editor — long marketplace rows were clipped at the old fixed 72.
  local width = 72
  for _, l in ipairs(lines) do
    width = math.max(width, vim.fn.strdisplaywidth(l) + 4)
  end
  width = math.min(width, math.max(40, vim.o.columns - 4))
  local cap = math.min(22, math.max(4, vim.o.lines - 8))
  local height = math.min(cap, #lines)
  local buf = vim.api.nvim_create_buf(false, true)
  vim.bo[buf].buftype = 'nofile'
  vim.bo[buf].bufhidden = 'wipe'
  vim.bo[buf].swapfile = false
  vim.api.nvim_buf_set_lines(buf, 0, -1, false, lines)
  vim.bo[buf].modifiable = false
  local cfg = {
    relative = 'editor',
    row = P.centered_row(height),
    col = P.centered_col(width),
    width = width,
    height = height,
    border = 'rounded',
    style = 'minimal',
  }
  if vim.fn.has('nvim-0.9') == 1 and type(title) == 'string' and title ~= '' then
    cfg.title = ' ' .. tostring(title) .. ' '
    cfg.title_pos = 'center'
  end
  local win = vim.api.nvim_open_win(buf, true, cfg)
  vim.wo[win].cursorline = true
  vim.wo[win].number = false
  vim.wo[win].signcolumn = 'no'
  vim.cmd('stopinsert') -- input window hands over in insert mode
  S.float.kind = 'picker'
  S.float.state = { values = values }
  S.float.buf = buf
  S.float.win = win
  P.float_key(buf, '<CR>', 'require("dsh_tui").picker_confirm()')
  P.float_key(buf, '<Esc>', 'require("dsh_tui").picker_cancel()')
  P.float_key(buf, 'q', 'require("dsh_tui").picker_cancel()')
  P.float_key(buf, 'G', 'require("dsh_tui").picker_jump("last")')
  P.float_key(buf, 'gg', 'require("dsh_tui").picker_jump("first")')
  P.lock_popup_buffer(buf)
  vim.api.nvim_win_set_cursor(win, { math.min(activeRow, #lines), 0 })
  P.attach_footer(win, PICKER_HINT)
  return buf, win
end

function P.picker_move(dir)
  local st = S.float.state
  if st == nil or S.float.kind ~= 'picker' or #st.values == 0 then return end
  local row = vim.api.nvim_win_get_cursor(S.float.win)[1]
  row = math.max(1, math.min(#st.values, row + dir))
  vim.api.nvim_win_set_cursor(S.float.win, { row, 0 })
end

function P.picker_jump(where)
  local st = S.float.state
  if st == nil or S.float.kind ~= 'picker' or #st.values == 0 then return end
  local row = where == 'last' and #st.values or 1
  vim.api.nvim_win_set_cursor(S.float.win, { row, 0 })
end

function P.picker_confirm()
  local st = S.float.state
  local row = vim.api.nvim_win_get_cursor(S.float.win)[1]
  row = math.max(1, math.min(#st.values, row)) -- G lands on the hint row: take the last entry
  local value = st.values[row]
  P.close_float()
  if S.channel and value ~= nil then
    vim.rpcnotify(S.channel, 'dsh-picker-selected', value)
  end
end

--- Re-render the OPEN picker in place (live lists: /tasks, /todo — the
--- statuses refresh while the float stays open). No-op when no picker is
--- open or the float closed meanwhile.
function P.update_picker(items)
  local st = S.float.state
  if st == nil or S.float.kind ~= 'picker' then return end
  local win = S.float.win
  local buf = S.float.buf
  if not (win and vim.api.nvim_win_is_valid(win)) then return end
  local values = {}
  local lines = {}
  for _, it in ipairs(items or {}) do
    if type(it) == 'table' and type(it.label) == 'string' then
      lines[#lines + 1] = single_line_label(it.label)
      values[#values + 1] = it.value
    end
  end
  if #lines == 0 then lines = { '（无选项）' } end
  st.values = values
  vim.bo[buf].modifiable = true
  vim.api.nvim_buf_set_lines(buf, 0, -1, false, lines)
  vim.bo[buf].modifiable = false
  local cap = math.min(22, math.max(4, vim.o.lines - 8))
  local height = math.min(cap, #lines)
  if vim.api.nvim_win_get_height(win) ~= height then
    vim.api.nvim_win_set_height(win, height)
  end
  local row = vim.api.nvim_win_get_cursor(win)[1]
  if row > #lines then
    vim.api.nvim_win_set_cursor(win, { math.max(1, #lines), 0 })
  end
end

--- Close the picker without emitting dsh-picker-cancelled. The runner uses
--- this when an external signal aborts an approval picker: it already settles
--- the promise and advances the queue, and a late cancel notification would
--- settle the NEXT picker.
function P.picker_close_silent()
  P.close_float()
end

function P.picker_cancel()
  P.close_float()
  if S.channel then
    vim.rpcnotify(S.channel, 'dsh-picker-cancelled')
  end
end

return P
