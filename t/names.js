return JSON.stringify({ v: L.VIEWS.map((v, i) => [i, v.ja, v.info || v.t || v.d || '']), it: L.ITEMS.map((x, i) => [i, x.ja, !!x.pel]), ex: L.EXPO });
