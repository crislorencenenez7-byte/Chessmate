#!/data/data/com.termux/files/usr/bin/bash

for img in public/themes/board-rose.webp public/themes/board-christmas.webp; do
  echo
  echo "===== $img ====="

  echo "--- Horizontal center scan ---"
  magick "$img" -crop 960x1+0+480 txt:- |
    awk -F '[:,()]' 'NR>1 && $1 ~ /^[0-9]+$/ {
      x=$1
      color=$5","$6","$7
      if (color != last) {
        print "x=" x, "color=" color
        last=color
      }
    }' | head -35

  echo "--- Vertical center scan ---"
  magick "$img" -crop 1x960+480+0 txt:- |
    awk -F '[:,()]' 'NR>1 && $1 ~ /^[0-9]+$/ {
      y=$2
      color=$5","$6","$7
      if (color != last) {
        print "y=" y, "color=" color
        last=color
      }
    }' | head -35
done
