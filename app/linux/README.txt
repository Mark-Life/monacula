Monacula: a light text editor.

  ./monacula FILE              open a file
  ./monacula --register        put it into the apps of your desktop, for "Open With"
  ./monacula --unregister      take it out again

Leave the files in this folder together. You may move the folder: then call --register once more.
It needs Debian 13, Ubuntu 24.04, Fedora 43 or newer, a processor from 2013 or later (AVX2), and a Vulkan driver.
If something is missing, it says what.

To remove it: --unregister, then delete this folder, ~/.local/state/monacula and ~/.config/monacula.

https://github.com/Mark-Life/monacula
