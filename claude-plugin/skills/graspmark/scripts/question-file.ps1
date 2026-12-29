# Watches a question file and reads its answers. question-file.sh does the same in bash, and says there
# what the commands do.
#
#   question-file.ps1 check    <file>
#   question-file.ps1 written  <file>
#   question-file.ps1 watch    <file> <heading>
#   question-file.ps1 take     <file> <heading> <state line>
#   question-file.ps1 settings <project folder>
#
# For Windows PowerShell 5.1 and PowerShell 7. This file is ASCII, because 5.1 reads a script without a
# byte order mark in the code page of the computer.
param([string]$Command, [string]$File, [string]$Heading, [string]$StateLine)

Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
# Without this, an error under -File can end with code 0.
trap {
	[Console]::Error.WriteLine("question-file: $_")
	exit 1
}

$Utf8 = New-Object System.Text.UTF8Encoding $false
$Sign = '<!-- graspmark:send -->'

function Write-Bytes([byte[]]$Bytes) {
	$out = [Console]::OpenStandardOutput()
	$out.Write($Bytes, 0, $Bytes.Length)
	$out.Flush()
}

function Write-Text([string]$Text) { Write-Bytes $Utf8.GetBytes($Text + "`n") }

# Other programs may write, rename or delete the file meanwhile.
function Read-Bytes([string]$Path) {
	$share = [IO.FileShare]'ReadWrite, Delete'
	$stream = New-Object IO.FileStream $Path, ([IO.FileMode]::Open), ([IO.FileAccess]::Read), $share
	try {
		$copy = New-Object IO.MemoryStream
		$stream.CopyTo($copy)
		return , $copy.ToArray()
	} finally {
		$stream.Dispose()
	}
}

# Without the byte order mark, with "\n" as line end.
function ConvertTo-Text([byte[]]$Bytes) {
	return $Utf8.GetString($Bytes).TrimStart([char]0xFEFF).Replace("`r", '')
}

function Get-Body([string]$Text) {
	$end = $Text.IndexOf("`n")
	if ($end -lt 0) { return '' }
	return $Text.Substring($end + 1)
}

function Get-Heading([string]$Text) {
	foreach ($line in (Get-Body $Text).Split("`n")) {
		if ($line.StartsWith('# ', [StringComparison]::Ordinal)) { return $line.TrimEnd(' ', "`t") }
	}
	return ''
}

function Get-DoneBox([string]$Text) {
	$box = 'none'
	$fence = ''
	foreach ($line in $Text.Split("`n")) {
		$found = [regex]::Match($line, '^ {0,3}(`{3,}|~{3,})(.*)$')
		$signs = $found.Groups[1].Value
		$rest = $found.Groups[2].Value
		if ($fence) {
			if ($found.Success -and $signs.StartsWith($fence, [StringComparison]::Ordinal) -and $rest -match '^[ \t]*$') {
				$fence = ''
			}
		} elseif ($found.Success -and -not ($signs[0] -eq '`' -and $rest.Contains('`'))) {
			$fence = $signs
		} else {
			$task = [regex]::Match($line, '^ {0,3}[-*+] \[([ xX])\] ')
			if ($task.Success -and $line.Contains($Sign)) {
				$box = if ($task.Groups[1].Value -eq ' ') { 'empty' } else { 'ticked' }
			}
		}
	}
	return $box
}

function Get-FullPath([string]$Path) {
	return $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Path)
}

# Where the text of the last "written" or "take" is remembered.
function Get-MemoryPath([string]$Path) {
	$hash = [Security.Cryptography.SHA256]::Create().ComputeHash($Utf8.GetBytes($Path.ToLowerInvariant()))
	$name = [BitConverter]::ToString($hash, 0, 8).Replace('-', '')
	return Join-Path ([IO.Path]::GetTempPath()) "question-file-$name"
}

# Nothing when a program has cleaned the temporary folder.
function Read-Memory([string]$Path) {
	try {
		return [IO.File]::ReadAllText($Path, $Utf8)
	} catch [IO.FileNotFoundException], [IO.DirectoryNotFoundException] {
		return $null
	}
}

# Sign by sign. "-ceq" follows the rules of a language and skips some signs.
function Test-Same([string]$One, [string]$Other) { return [string]::Equals($One, $Other) }

# The done box of the remembered text, which lacks the first line.
function Get-RememberedBox([string]$Path) { return Get-DoneBox ("`n" + (Read-Memory $Path)) }

function Write-Paused([string]$Text, [string]$MemoryPath) {
	# First, because the next "watch" can start at once.
	[IO.File]::WriteAllText($MemoryPath, (Get-Body $Text), $Utf8)
	Write-Text "paused: $given"
}

# Whether the text holds a round with another heading.
function Test-Replaced([string]$Text) {
	$now = Get-Heading $Text
	return $now -and -not (Test-Same $now $Heading)
}

function Get-UserSettingsFile {
	if ($env:APPDATA) { return "$env:APPDATA/Code/User/settings.json" }
	if (Test-Path "$HOME/Library") { return "$HOME/Library/Application Support/Code/User/settings.json" }
	return "$HOME/.config/Code/User/settings.json"
}

# "=" and the value of a setting. Nothing when the file does not have it, "!" when it is no text.
function Get-SettingIn([string]$Path, [string]$Name) {
	if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return '' }
	$found = ''
	$start = '^[ \t]*"graspmark\.questions\.' + $Name + '"[ \t]*:[ \t]*'
	foreach ($line in (ConvertTo-Text (Read-Bytes $Path)).Split("`n")) {
		if ($line -cnotmatch $start) { continue }
		$value = [regex]::Match($line, $start + '"([^"]*)"')
		$found = if ($value.Success) { '=' + $value.Groups[1].Value } else { '!' }
	}
	return $found
}

# The folder goes into a command of a shell, so of ASCII only harmless signs may be in it. The block of
# Unicode from U+2000 to U+203F holds quotation marks that PowerShell takes for its own.
function Test-FolderInside([string]$Folder) {
	return $Folder -cmatch '\A(?!/)[A-Za-z0-9 ._/\-\u0080-\u1FFF\u2040-\uFFFF]*\z' -and "/$Folder/" -notmatch '/\.\./'
}

# The folder has no list of values.
function Get-Setting([string]$Name, [string]$Default, [string[]]$Others) {
	$from = 'project'
	$found = Get-SettingIn (Join-Path $File '.vscode/settings.json') $Name
	if (-not $found) {
		$from = 'user'
		$found = Get-SettingIn (Get-UserSettingsFile) $Name
	}
	if ($found.StartsWith('=')) {
		$value = $found.Substring(1)
		if ($Name -eq 'folder') {
			$value = $value.Replace('\\', '/')
			$valid = Test-FolderInside $value
		} else {
			$valid = (@($Default) + $Others) -ccontains $value
		}
		if ($valid) { return "graspmark.questions.$Name ($from): $value" }
	}
	return "graspmark.questions.$Name (default): $Default"
}

if (-not $Command -or -not $File) { throw 'a command and a file are needed' }
$given = $File
$File = Get-FullPath $File
if (('watch', 'take') -ccontains $Command -and -not $Heading) { throw 'the heading is needed' }

switch -CaseSensitive ($Command) {
	'check' { Write-Text (Get-DoneBox (ConvertTo-Text (Read-Bytes $File))) }
	'written' {
		$text = ConvertTo-Text (Read-Bytes $File)
		if (-not (Get-Heading $text)) { throw 'the file has no line that begins with "# "' }
		$box = Get-DoneBox $text
		if ($box -ne 'empty') { throw "the done box has to be empty, but it is: $box" }
		[IO.File]::WriteAllText((Get-MemoryPath $File), (Get-Body $text), $Utf8)
	}
	'watch' {
		$memory = Get-MemoryPath $File
		if (-not (Test-Path -LiteralPath $memory)) { throw 'run "written" first' }
		$last = $null
		$isPausing = $false
		while ($true) {
			# The file can be missing for a moment while a program writes it.
			$text = try { ConvertTo-Text (Read-Bytes $File) } catch { $null }
			if ($null -eq $text) {
				# Nothing to look at.
			} elseif ($null -ne $last -and (Test-Same $text $last)) {
				if ($isPausing) {
					Write-Paused $text $memory
					exit 0
				}
			} else {
				$last = $text
				$isPausing = $false
				if (Test-Replaced $text) {
					Write-Text "replaced: $given"
					exit 0
				}
				if ((Get-DoneBox $text) -ne 'ticked') {
					$isPausing = (Get-RememberedBox $memory) -eq 'ticked'
				} elseif (-not (Test-Same (Get-Body $text) (Read-Memory $memory))) {
					Write-Text "answered: $given"
					exit 0
				}
			}
			Start-Sleep -Seconds 1
		}
	}
	'take' {
		if (-not $StateLine) { throw 'the state line is needed' }
		$state = $Utf8.GetBytes($StateLine)
		$now = Read-Bytes $File
		do {
			$bytes = $now
			$text = ConvertTo-Text $bytes
			if (Test-Replaced $text) {
				Write-Text "replaced: $given"
				exit 3
			}
			if ((Get-DoneBox $text) -ne 'ticked') {
				Write-Paused $text (Get-MemoryPath $File)
				exit 4
			}
			$end = [Array]::IndexOf($bytes, [byte]10)
			if ($end -lt 0) { $end = $bytes.Length }
			if ($end -gt 0 -and $bytes[$end - 1] -eq 13) { $end-- }
			$new = New-Object IO.MemoryStream
			if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
				$new.Write($bytes, 0, 3)
			}
			$new.Write($state, 0, $state.Length)
			$new.Write($bytes, $end, $bytes.Length - $end)
			# Somebody may have saved the file meanwhile. Then start over with the new text.
			$now = Read-Bytes $File
		} while ([Convert]::ToBase64String($now) -cne [Convert]::ToBase64String($bytes))
		[IO.File]::WriteAllBytes($File, $new.ToArray())
		# Only now, so that an answer counts as read only when that worked.
		[IO.File]::WriteAllText((Get-MemoryPath $File), (Get-Body $text), $Utf8)
		Write-Bytes $bytes
	}
	'settings' {
		if (-not (Test-Path -LiteralPath $File -PathType Container)) { throw 'the project folder does not exist' }
		Write-Text (Get-Setting 'askInFile' 'whenUseful' @('always', 'onlyWhenAsked'))
		Write-Text (Get-Setting 'folder' '' @())
		Write-Text (Get-Setting 'diagrams' 'plantuml' @('images', 'none'))
	}
	default { throw "unknown command: $Command" }
}
