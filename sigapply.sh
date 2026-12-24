#!/bin/bash
# S状結腸の走行を求めて sig.js へ書き込み、組み立てる
cd "$(dirname "$0")"; ${BPY:-python3} sigpath.py | grep -v "^[mf][01] \[\[" ; ${BPY:-python3} sigpath.py put; ./all.sh js 2>&1 | tail -n 1
