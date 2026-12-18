# Joins the wrapped lines of changelog entries: GitHub release notes turn
# every newline into a line break, so a wrapped entry would show wrapped.
# A line indented with spaces (not a nested list item) continues the one
# above it, unless that one is blank.
function flush() { if (have) print prev; have = 0 }
/^ +[^ ]/ && !/^ +([-*+]|[0-9]+\.) / && have && prev != "" {
  sub(/^ +/, "")
  prev = prev " " $0
  next
}
{ flush(); prev = $0; have = 1 }
END { flush() }
