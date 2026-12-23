export NODE_PATH=/usr/local/lib/node_modules_global; cd /tmp/claude-0/s/946049088068/scratchpad/cv
for g in $2; do timeout 100 node cap.cjs $1 $g > log_$1_$g 2>&1 & done; wait; for g in $2; do echo "[$1 $g]"; cut -c1-170 log_$1_$g; done
