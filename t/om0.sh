#!/bin/bash
# めくった大網を4方向から撮る：./om0.sh 接頭辞
n=${1:-om}; cd "$(dirname "$0")"
(FRESH=1 VP=900x560 timeout 80 node r.cjs iv.cjs "{\"${n}_a\":[-0.194,0.557,2,0,0],\"${n}_b\":[0,0.42,3,0,0]}" 0 '{"pose":0,"om":1,"si":0}' | grep -v shot &
FRESH=1 VP=900x560 timeout 80 node r.cjs iv.cjs "{\"${n}_c\":[-0.9,0.25,3,0,1],\"${n}_d\":[0.35,0.75,5,0,0]}" 0 '{"pose":0,"om":1,"si":0}' | grep -v shot & wait)
node atl17.cjs shots/${n}_atl '[{"st":{"pose":0,"om":1,"si":0},"only":["a_omen","a_stom","a_colT","a_colA","a_colD","a_liver","a_gb","a_spleen","a_si"],"pos":[0,46,8],"tgt":[0,4,-4]},{"st":{"pose":3,"om":1,"si":1,"sex":"m"},"only":["a_omen","a_stom","a_colT","a_colA","a_colD","a_liver","a_gb","a_spleen","a_si"],"pos":[14,34,20],"tgt":[0,4,-6]}]'
