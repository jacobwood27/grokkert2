#!/bin/zsh
# remote.sh sync | run '<cmd>' : the render box (render@voyager) does the heavy work; this syncs the project there and runs commands
#   in it with user-local Node 22 and ffmpeg 8.1 and Chrome on Vulkan (ANGLE gl-egl loses the WebGL context on that box)
R=${RENDER_HOST:-render@voyager}; RD=${REMOTE_DIR:-render-projects/grokkert2}
VK='--ignore-gpu-blocklist --enable-gpu-rasterization --disable-gpu-watchdog --disable-renderer-backgrounding --disable-background-timer-throttling --use-angle=vulkan --enable-features=Vulkan'
ENV="export ${GPU:+MESA_VK_DEVICE_SELECT=$([ "$GPU" = 1 ] && echo 10de:13f0 || echo 10de:1bb1) MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE=1} PATH=\$HOME/opt/node-v22.11.0-linux-x64/bin:\$HOME/opt/ffmpeg-n8.1-latest-linux64-gpl-8.1/bin:\$PATH CHROME_ARGS='$VK'"
case $1 in
  sync) cd ${0:A:h}/.. && ssh $R "mkdir -p $RD" && rsync -az --exclude 'deliver/' --exclude 'renders/' --exclude 'ref/' --exclude '*.mp4' --exclude '.DS_Store' ./ $R:$RD/ ;;
  run)  ssh $R "$ENV; cd $RD && $2" ;;
  get)  cd ${0:A:h}/.. && mkdir -p $2 && rsync -az $R:$RD/$2/ $2/ ;;
esac
