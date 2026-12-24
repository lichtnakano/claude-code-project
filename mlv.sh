# お手本の視野をまとめて lv.json に入れ、組み立て直す：./mlv.sh 科目 …
cd "$(dirname "$0")" && python3 - "$@" <<'PY'
import json,sys
B='./'; d=json.load(open(B+'lv.json'))
for c in sys.argv[1:]: d.update(json.load(open(B+'lv/%s.json'%c)))
json.dump(d,open(B+'lv.json','w'),ensure_ascii=False); print('お手本',len(d))
PY
./all.sh js | tail -1
