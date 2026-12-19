#!/usr/bin/env bash
# Ten Floors Down (lift scene reconstruction): one long GPT-6.3 Astra session via Codex CLI, kept alive for a fixed wall-clock budget.
# usage: ./run.sh [MINUTES]   (default 180)
# Stop early: create a file named STOP in this directory.
# If the model ends its turn before the deadline, the same thread is resumed with the time left.
# A snapshot commit is made every 10 minutes from outside the sandbox (the sandbox cannot write .git).
set -uo pipefail
cd "$(dirname "$0")"
ROOT_W="$(pwd -W)"
MIN=${1:-60}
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
TID="<thread id of the first scooter session>"; s=0; quick=0
while :; do
  now=$(date +%s); left=$(( END - now ))
  [ -f STOP ] && { log "STOP file found"; break; }
  [ $left -lt 420 ] && { log "less than 7 min left, ending"; break; }
  [ $quick -ge 3 ] && { log "three sessions in a row ended within 2 minutes, giving up (see logs)"; break; }
  s=$((s+1)); t0=$now
  if [ -z "$TID" ]; then
    sed "s/DEADLINE_PLACEHOLDER/$(fmt $END)/" PROMPT_SCOOTERS.md > logs/prompt_scooters.md
    log "session $s: new thread, $((left/60)) min left"
    timeout $(( left + 240 )) codex --search exec "${COMMON[@]}" -s workspace-write -C "$ROOT_W" - \
      < logs/prompt_scooters.md > "logs/scooter2_session_$s.jsonl" 2> "logs/scooter2_session_$s.err"
    rc=$?
    TID=$(grep -m1 -o '"thread_id":"[^"]*"' "logs/scooter2_session_$s.jsonl" | cut -d'"' -f4)
    log "session $s exit $rc thread ${TID:-none}"
  else
    msg="The session is extended: the new hard deadline is $(fmt $END), about $((left/60)) minutes from now. The project owner looked at your scooters and supplied a daytime photograph of a typical Taiwanese kerbside scooter row: reference/owner/street_row.jpg (see also the owner note at 19:40 in JOURNAL.md). Open it with the image viewer first, and put your side, rear and along-the-row views next to it. The verdict on the current models: parts and proportions are right, but the bodywork still reads as folded plates and the front half is too round and toy-like. Work on these in order: (1) the body side as ONE long smooth painted surface that runs unbroken from under the seat to the tail, with a soft crease, not separate facets; (2) a slim front with a narrow apron and a tight front mudguard; (3) a large red tail-lamp cluster wrapping the tail, with the plate below; (4) long flat black seats and mirrors on tall thin stalks; (5) parking as in the photograph: nose to the kerb, tails to the road, in painted bays, almost touching, slightly irregular, if that agrees with reference/frames/f_096 to f_100 (check which way they face there and follow the video where the two differ); (6) the colour mix: mostly silver, white, black and dark red, one blue, one cream round-bodied retro one, a windscreen and a top box here and there. Use the photograph for shape only: no plates, signs or brands from it, and never copy it into out/ or dist/. All rules in PROMPT_SCOOTERS.md still hold. After each change re-shoot the turntable and the row and compare with the photograph. Keep the page loading without errors and npm test passing, keep the journal and out/timeline going, and reserve the last 12 minutes for the final build, the after set from the same views as the 1813 before set, the performance probe and the README section. Do not end your turn before the deadline."
    log "session $s: resume $TID, $((left/60)) min left"
    timeout $(( left + 240 )) codex --search exec resume "${COMMON[@]}" -c sandbox_mode="workspace-write" "$TID" "$msg" </dev/null \
      > "logs/scooter2_session_$s.jsonl" 2> "logs/scooter2_session_$s.err"
    rc=$?
    log "session $s exit $rc"
  fi
  dur=$(( $(date +%s) - t0 ))
  grep -o '"type":"error","message":"[^"]*"' "logs/scooter2_session_$s.jsonl" | tail -1 | tee -a logs/timing.txt
  grep -o '"usage":{[^}]*}' "logs/scooter2_session_$s.jsonl" | tail -1 | tee -a logs/timing.txt
  if [ $dur -lt 120 ]; then quick=$((quick+1)); sleep 20; else quick=0; fi
  git add -A >/dev/null 2>&1; git commit -qm "end of session $s (+$(( ($(date +%s)-START)/60 )) min)" >/dev/null 2>&1
done
touch logs/.done; kill $SNAP $HOST 2>/dev/null; kill "$(cat logs/.host_pid 2>/dev/null)" 2>/dev/null; rm -f logs/.host_pid
git add -A >/dev/null 2>&1; git commit -qm "end of run (+$(( ($(date +%s)-START)/60 )) min)" >/dev/null 2>&1
log "RUN end, elapsed $(( ($(date +%s)-START)/60 )) min, sessions $s"
