#!/usr/bin/env bash
# Watches a question file and reads its answers. question-file.ps1 does the same in PowerShell.
#
#   question-file.sh check    <file>                         none, empty or ticked: the done box
#   question-file.sh written  <file>                         after writing a round of questions
#   question-file.sh watch    <file> <heading>               ends when the user has sent an answer or pauses
#   question-file.sh take     <file> <heading> <state line>  prints the answers, writes the state line
#   question-file.sh settings <project folder>               the settings that hold, and from where
#
# "Sent" means: the last done box is ticked, and the text differs from the one that was written or
# taken last. The first line, the state line, does not count. A done box is a task that holds
# `<!-- graspmark:send -->`, outside of fenced code blocks; Graspmark uses the same definition.
#
# "Paused" means: the text that was taken last had a ticked done box, and now the box is empty or gone.
# `watch` says so when the file stays like that for a second, because a program can empty the file for a
# moment while it writes. `take` says so for every box that is not ticked, prints no answers, changes
# nothing in the file and ends with 4. Both remember the text, so the next `watch` waits for the next "Send".
#
# The heading is the first line that begins with "# ". It tells one round from another: when the file
# holds another one, `watch` and `take` say "replaced", and `take` changes nothing and ends with 3.
set -euo pipefail
# Bytes, not letters: the text can hold anything.
export LC_ALL=C

BOM=$'\xef\xbb\xbf'

fail() {
	echo "question-file: $1" >&2
	exit 1
}

# The text of the file, with a dot behind it, because $(...) drops the line ends at the end.
read_file() { cat -- "$1" && echo .; }

body() { tail -n +2 | tr -d '\r'; }

heading_of() {
	body | awk '!found && /^# / { found = 1; sub(/[ \t]+$/, ""); print }'
}

done_box() {
	tr -d '\r' | awk '
		NR == 1 { sub(/^\357\273\277/, "") }
		{ line = $0; sub(/^ ? ? ?/, "", line) }
		match(line, /^(```+|~~~+)/) {
			signs = substr(line, 1, RLENGTH); rest = substr(line, RLENGTH + 1)
			if (fence != "") { if (index(signs, fence) == 1 && rest ~ /^[ \t]*$/) fence = ""; next }
			if (!(signs ~ /^`/ && index(rest, "`"))) { fence = signs; next }
		}
		fence == "" && line ~ /^[-*+] \[[ xX]\] / && index(line, "<!-- graspmark:send -->") {
			box = substr(line, 4, 1) == " " ? "empty" : "ticked"
		}
		END { print box == "" ? "none" : box }'
}

# Where the text of the last `written` or `take` is remembered.
memory_of() {
	local folder
	folder=$(cd -- "$(dirname -- "$1")" && pwd -P)
	echo "${TMPDIR:-/tmp}/question-file-$(printf %s "$folder/$(basename -- "$1")" | cksum | cut -d ' ' -f 1)"
}

# The done box of the remembered text, which lacks the first line.
remembered_box() { { echo; cat -- "$1" 2>/dev/null; } | done_box; }

say_paused() {
	# First, because the next `watch` can start at once.
	printf %s "$1" | body > "$2"
	echo "paused: $file"
}

# Whether the text holds a round with another heading.
is_replaced() {
	local now
	now=$(printf %s "$1" | heading_of)
	[ -n "$now" ] && [ "$now" != "$2" ]
}

settings_file_of_user() {
	case $(uname -s) in
	MINGW* | MSYS* | CYGWIN*) echo "${APPDATA:-}/Code/User/settings.json" ;;
	Darwin) echo "$HOME/Library/Application Support/Code/User/settings.json" ;;
	*) echo "$HOME/.config/Code/User/settings.json" ;;
	esac
}

# Prints "=" and the value of a setting. Nothing when the file does not have it, "!" when it is no text.
setting_in() {
	[ -f "$1" ] || return 0
	tr -d '\r' < "$1" | awk -v name="\"graspmark.questions.$2\"" '
		{ line = $0; sub(/^[ \t]+/, "", line) }
		index(line, name) == 1 {
			rest = substr(line, length(name) + 1)
			if (rest !~ /^[ \t]*:/) next
			sub(/^[ \t]*:[ \t]*/, "", rest)
			found = "!"
			if (match(rest, /^"[^"]*"/)) found = "=" substr(rest, 2, RLENGTH - 2)
		}
		END { if (found != "") print found }'
}

# The folder goes into a command of a shell, so of ASCII only harmless signs may be in it. The block of
# Unicode from U+2000 to U+203F holds quotation marks that PowerShell takes for its own.
is_folder_inside() {
	case $(printf %s "$1" | tr -d '\200-\377') in
	*[!A-Za-z0-9\ ._/-]*) return 1 ;;
	esac
	case $1 in
	/* | *$'\xe2\x80'*) return 1 ;;
	esac
	case "/$1/" in
	*/../*) return 1 ;;
	esac
}

# setting <project folder> <name> <default> [<other value>...]; the folder has no list of values.
setting() {
	local project=$1 name=$2 default=$3 from=project found value one
	shift 2
	found=$(setting_in "$project/.vscode/settings.json" "$name")
	if [ -z "$found" ]; then
		from=user
		found=$(setting_in "$(settings_file_of_user)" "$name")
	fi
	value=${found#=}
	if [[ $found == =* ]]; then
		if [ "$name" = folder ]; then
			value=${value//\\\\//}
			if is_folder_inside "$value"; then
				echo "graspmark.questions.$name ($from): $value"
				return
			fi
		else
			for one in "$@"; do
				if [ "$one" = "$value" ]; then
					echo "graspmark.questions.$name ($from): $value"
					return
				fi
			done
		fi
	fi
	echo "graspmark.questions.$name (default): $default"
}

[ $# -ge 2 ] || fail 'a command and a file are needed'
command=$1
file=$2

case $command in
check)
	text=$(read_file "$file")
	printf %s "${text%.}" | done_box
	;;
written)
	text=$(read_file "$file")
	[ -n "$(printf %s "${text%.}" | heading_of)" ] || fail 'the file has no line that begins with "# "'
	box=$(printf %s "${text%.}" | done_box)
	[ "$box" = empty ] || fail "the done box has to be empty, but it is: $box"
	memory=$(memory_of "$file")
	printf %s "${text%.}" | body > "$memory"
	;;
watch)
	heading=${3:?the heading is needed}
	memory=$(memory_of "$file")
	[ -e "$memory" ] || fail 'run "written" first'
	last=
	is_pausing=
	while :; do
		# The file can be missing for a moment while a program writes it.
		if ! text=$(read_file "$file" 2>/dev/null); then
			:
		elif [ "$text" = "$last" ]; then
			if [ "$is_pausing" ]; then
				say_paused "${text%.}" "$memory"
				exit
			fi
		else
			last=$text
			is_pausing=
			text=${text%.}
			if is_replaced "$text" "$heading"; then
				echo "replaced: $file"
				exit
			fi
			if [ "$(printf %s "$text" | done_box)" != ticked ]; then
				[ "$(remembered_box "$memory")" != ticked ] || is_pausing=1
			elif ! printf %s "$text" | body | cmp -s - "$memory"; then
				echo "answered: $file"
				exit
			fi
		fi
		sleep 1
	done
	;;
take)
	heading=${3:?the heading is needed}
	state=${4:?the state line is needed}
	memory=$(memory_of "$file")
	now=$(read_file "$file")
	while :; do
		read=$now
		text=${read%.}
		if is_replaced "$text" "$heading"; then
			echo "replaced: $file"
			exit 3
		fi
		if [ "$(printf %s "$text" | done_box)" != ticked ]; then
			say_paused "$text" "$memory"
			exit 4
		fi
		first=${text%%$'\n'*}
		new=$state
		[[ $first == "$BOM"* ]] && new=$BOM$new
		[[ $first == *$'\r' ]] && new+=$'\r'
		new+=${text:${#first}}
		# Somebody may have saved the file meanwhile. Then start over with the new text.
		now=$(read_file "$file")
		[ "$now" != "$read" ] || break
	done
	printf %s "$new" > "$file"
	# Only now, so that an answer counts as read only when that worked.
	printf %s "$text" | body > "$memory"
	printf %s "$text"
	;;
settings)
	[ -d "$file" ] || fail 'the project folder does not exist'
	setting "$file" askInFile whenUseful always onlyWhenAsked
	setting "$file" folder ''
	setting "$file" diagrams plantuml images none
	;;
*)
	fail "unknown command: $command"
	;;
esac
