#!/bin/bash
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"; P="C:/Users/paik1/Documents/site-model-maker/raw_render"
N=24
for i in $(seq 0 $((N-1))); do
  t=$(node -e "const t=$i/($N-1);const e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;console.log(e.toFixed(4))")
  y=$(node -e "console.log((-18+$i/($N-1)*30).toFixed(2))")
  m=$(node -e "console.log((1.55+$t*1.1).toFixed(3))")
  f=$(printf "%02d" $i)
  EXPLODE=$t YAW=$y DISTMUL=$m "$B" -b --python "$P/render_pan.py" -- hill "$P/seq/f$f.png" 1280 720 32 hero > /dev/null 2>&1
  echo "frame $f t=$t"
done
echo ALLDONE
