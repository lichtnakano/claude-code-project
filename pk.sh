#!/bin/bash
cd "$(dirname "$0")"; python3 pelpack.py | tail -n 1 | cut -c1-40 && ./all.sh js | tail -n 1
