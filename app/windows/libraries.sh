# Source it (`. app/windows/libraries.sh`) before `blood build`, in Git Bash: the programs then need nothing but Windows.
# Not every Windows has VCRUNTIME140.dll, so that part of the C runtime goes into the program.
# The linker looks first in this folder: here the static libraries stand in for the others.
# The rest, ucrt, is a part of Windows and stays outside.
trap 'rm -f msvcrt.lib vcruntime.lib libucrt.lib' EXIT
lib=$(ls -d "/c/Program Files/Microsoft Visual Studio"/*/*/VC/Tools/MSVC/*/lib/x64 | sort -V | tail -1)
cp "$lib/libcmt.lib" msvcrt.lib
cp "$lib/libvcruntime.lib" vcruntime.lib
cp "$(ls "/c/Program Files (x86)/Windows Kits/10/Lib"/*/ucrt/x64/ucrt.lib | sort -V | tail -1)" libucrt.lib
only_windows() { objdump -p "$1" | grep 'DLL Name' >dlls.txt; grep -qi kernel32 dlls.txt || { echo "$1: no list of libraries"; return 1; }; if grep -iE 'vcruntime|msvcp' dlls.txt; then return 1; fi; rm dlls.txt; }
