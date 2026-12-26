#!/usr/bin/env bash
# Starts the game whenever the codespace starts: on port 80, or on 3300 if 80 is not allowed there. What it says goes to logs/codespace.log.
cd "$(dirname "$0")/.." || exit 1
mkdir -p logs; : > logs/codespace.log
for port in ${PORTS:-80 3300}; do
  PORT=$port nohup setsid node server.js >> logs/codespace.log 2>&1 < /dev/null &
  for _ in $(seq 20); do
    sleep 0.5
    if grep -q "Battle Craft on .*:$port " logs/codespace.log; then echo "Battle Craft is running on port $port"; exit 0; fi
    kill -0 $! 2>/dev/null || break
  done
  echo "Port $port did not work"
done
echo "The game did not start: see logs/codespace.log"; exit 1
