# A language server that behaves as its first argument says. For the tests only.
# It must not need more than `sh`, `cat`, `dd`, `head`, `tr` and `yes`.
say() { printf 'Content-Length: %s\r\n\r\n%s' "${#1}" "$1"; }
cr=$(printf '\r')
hear() {
    size=0
    while IFS= read -r line; do
        line=${line%"$cr"}
        [ -n "$line" ] || break
        case $line in Content-Length:*) size=${line#*: } ;; esac
    done
    [ "$size" -gt 0 ] || exit 3
    body=$(dd bs=1 count="$size" 2>/dev/null)
    id=${body#*'"id":'}
    id=${id%%,*}
}
start() {
    hear
    say '{"id":'"$id"',"result":{"capabilities":{"hoverProvider":true,"textDocumentSync":1}}}'
}
# After the start come `initialized`, the text and the question.
answer() { hear; hear; hear; say '{"id":'"$id"',"result":{"contents":"hi"}}'; hear; }

case $1 in
    good) start; echo done >&2; answer ;;
    dies) start; echo 'out of luck' >&2; exit 7 ;;
    junk) yes nonsense ;;
    refuses) hear; say '{"id":'"$id"',"error":{"code":1,"message":"no licence"}}'; while :; do sleep 1; done ;;
    reads) start; cat >/dev/null ;;
    deaf) start; while :; do sleep 1; done ;;
    mute) trap '' TERM; while :; do sleep 1; done ;;
    side) yes noise >&2 & start; answer ;;
    flood)
        start
        text=$(head -c 200000 /dev/zero | tr '\0' ' ')
        while :; do say '{"method":"window/logMessage","params":{"message":"'"$text"'"}}'; done ;;
esac
