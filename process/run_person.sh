#!/usr/bin/env bash
# Ten Floors Down (lift scene reconstruction): one long GPT-6.3 Astra session via Codex CLI, kept alive for a fixed wall-clock budget.
# usage: ./run.sh [MINUTES]   (default 180)
# Stop early: create a file named STOP in this directory.
# If the model ends its turn before the deadline, the same thread is resumed with the time left.
# A snapshot commit is made every 10 minutes from outside the sandbox (the sandbox cannot write .git).
set -uo pipefail
cd "$(dirname "$0")"
ROOT_W="$(pwd -W)"
MIN=${1:-120}
mkdir -p logs out/shots out/timeline
START=$(date +%s); END=$(( START + MIN*60 ))
fmt() { date -d "@$1" '+%Y-%m-%d %H:%M:%S'; }
log() { echo "$(date '+%F %T') $*" | tee -a logs/timing.txt; }
rm -f STOP logs/.done
log "RUN start, budget ${MIN} min, deadline $(fmt $END)"

# background snapshot commits: the commit history is the replayable record of the session
(
  n=0
  while [ ! -f logs/.done ]; do
    sleep 600 & wait $!
    n=$((n+1))
    git add -A >/dev/null 2>&1
    git commit -qm "snapshot $n at $(date '+%H:%M') (+$(( ($(date +%s)-START)/60 )) min)" >/dev/null 2>&1 \
      && echo "$(date '+%F %T') snapshot $n $(git rev-parse --short HEAD)" >> logs/timing.txt
  done
) &
SNAP=$!

# render host: a headless Chromium outside the sandbox that photographs and drives the game on request
# (see ../freeride-descent-host/server.mjs). Restarted if it dies.
(
  while [ ! -f logs/.done ]; do
    node ../freeride-descent-host/server.mjs "$ROOT_W" >> logs/host.log 2>&1 &
    echo $! > logs/.host_pid
    wait $!
    [ -f logs/.done ] || { echo "$(date '+%F %T') render host exited, restarting" >> logs/timing.txt; sleep 5; }
  done
) &
HOST=$!

COMMON=(-m gpt-6.3-astra -c model_reasoning_effort=ultra -c sandbox_workspace_write.network_access=true -c approval_policy="never" -c mcp_servers.blender.enabled=false --json)
TID=""; s=0; quick=0
while :; do
  now=$(date +%s); left=$(( END - now ))
  [ -f STOP ] && { log "STOP file found"; break; }
  [ $left -lt 420 ] && { log "less than 7 min left, ending"; break; }
  [ $quick -ge 3 ] && { log "three sessions in a row ended within 2 minutes, giving up (see logs)"; break; }
  s=$((s+1)); t0=$now
  if [ -z "$TID" ]; then
    sed "s/DEADLINE_PLACEHOLDER/$(fmt $END)/" PROMPT_PERSON.md > logs/prompt_person.md
    log "session $s: new thread, $((left/60)) min left"
    timeout $(( left + 240 )) codex --search exec "${COMMON[@]}" -s workspace-write -C "$ROOT_W" - \
      < logs/prompt_person.md > "logs/person_session_$s.jsonl" 2> "logs/person_session_$s.err"
    rc=$?
    TID=$(grep -m1 -o '"thread_id":"[^"]*"' "logs/person_session_$s.jsonl" | cut -d'"' -f4)
    log "session $s exit $rc thread ${TID:-none}"
  else
    msg="Your turn ended, but the session is not over: the hard deadline is still $(fmt $END), about $((left/60)) minutes from now. Continue the same task under the same rules in PROMPT_PERSON.md. First append a JOURNAL.md entry with the current time, then re-shoot both people in the lift mirrors at 25.5 to 29 s and from outside in each zone, look at them next to the reference frames of the lift ride, write down the five things that most make the person look pasted into the scene, and work on them in order. Keep the page loading without errors, keep npm test passing, keep saving out/timeline screenshots. Do not end your turn before the deadline; reserve the last 15 minutes for the final build, the after set, the performance probe with and without a person, and the README section."
    log "session $s: resume $TID, $((left/60)) min left"
    timeout $(( left + 240 )) codex --search exec resume "${COMMON[@]}" -c sandbox_mode="workspace-write" "$TID" "$msg" </dev/null \
      > "logs/person_session_$s.jsonl" 2> "logs/person_session_$s.err"
    rc=$?
    log "session $s exit $rc"
  fi
  dur=$(( $(date +%s) - t0 ))
  grep -o '"type":"error","message":"[^"]*"' "logs/person_session_$s.jsonl" | tail -1 | tee -a logs/timing.txt
  grep -o '"usage":{[^}]*}' "logs/person_session_$s.jsonl" | tail -1 | tee -a logs/timing.txt
  if [ $dur -lt 120 ]; then quick=$((quick+1)); sleep 20; else quick=0; fi
  git add -A >/dev/null 2>&1; git commit -qm "end of session $s (+$(( ($(date +%s)-START)/60 )) min)" >/dev/null 2>&1
done
touch logs/.done; kill $SNAP $HOST 2>/dev/null; kill "$(cat logs/.host_pid 2>/dev/null)" 2>/dev/null; rm -f logs/.host_pid
git add -A >/dev/null 2>&1; git commit -qm "end of run (+$(( ($(date +%s)-START)/60 )) min)" >/dev/null 2>&1
log "RUN end, elapsed $(( ($(date +%s)-START)/60 )) min, sessions $s"
