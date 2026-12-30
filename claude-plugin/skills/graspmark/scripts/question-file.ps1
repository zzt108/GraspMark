# Watches a question file and reads its answers. question-file.sh does the same in bash, and says there
# what the commands do.
#
#   question-file.ps1 check    <file>
#   question-file.ps1 written  <file>
#   question-file.ps1 watch    <file> <heading>
#   question-file.ps1 take     <file> <heading> <state line>
#   question-file.ps1 finish   <file> <heading> <state line>
#   question-file.ps1 settings <project folder>
#   question-file.ps1 handoff  <main folder>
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

# Exists while the round of this remembered text has not been signalled.
function Get-MarkerPath([string]$MemoryPath) { return "$MemoryPath-new" }

# Whether this script has deleted it. Only one of several scripts can do it.
function Remove-Marker([string]$Path) {
	try {
		$options = [IO.FileOptions]::DeleteOnClose
		(New-Object IO.FileStream $Path, ([IO.FileMode]::Open), ([IO.FileAccess]::Read), ([IO.FileShare]::None), 1, $options).Dispose()
		return $true
	} catch {
		return $false
	}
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

# Writes the state line in the place of the first line, and returns the file as it was. If the done box is not ticked at
# so many looks in a row, one each second, it writes nothing, and says so in IsPaused. With another round in the file the
# script ends.
function Write-State([int]$Looks) {
	$state = $Utf8.GetBytes($StateLine)
	$looked = 0
	$now = Read-Bytes $File
	while ($true) {
		$bytes = $now
		$text = ConvertTo-Text $bytes
		if (Test-Replaced $text) {
			Write-Text "replaced: $given"
			exit 3
		}
		if ((Get-DoneBox $text) -ne 'ticked') {
			$looked++
			if ($looked -eq $Looks) { return @{ Text = $text; Bytes = $bytes; IsPaused = $true } }
			Start-Sleep -Seconds 1
			$now = Read-Bytes $File
			continue
		}
		$looked = 0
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
		if ([Convert]::ToBase64String($now) -ceq [Convert]::ToBase64String($bytes)) { break }
	}
	[IO.File]::WriteAllBytes($File, $new.ToArray())
	return @{ Text = $text; Bytes = $bytes; IsPaused = $false }
}

# The folder of the project that holds a file: the first one above it with settings of VS Code or with Git. If there
# is none, the topmost folder, which has no settings then.
function Get-Project([string]$Path) {
	$folder = [IO.Path]::GetDirectoryName($Path)
	while (-not ((Test-Path -LiteralPath "$folder/.vscode/settings.json") -or (Test-Path -LiteralPath "$folder/.git"))) {
		$parent = [IO.Path]::GetDirectoryName($folder)
		if (-not $parent) { break }
		$folder = $parent
	}
	return $folder
}

function Get-UserSettingsFile {
	if ($env:APPDATA) { return "$env:APPDATA/Code/User/settings.json" }
	if (Test-Path "$HOME/Library") { return "$HOME/Library/Application Support/Code/User/settings.json" }
	return "$HOME/.config/Code/User/settings.json"
}

# "=" and the value of a setting. Nothing when the file does not have it, "!" when it is no text.
# With -ForSound, a file that cannot be read counts as one without the setting: the watching must not end because of
# a sound.
function Get-SettingIn([string]$Path, [string]$Name, [switch]$ForSound) {
	if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return '' }
	$found = ''
	$bytes = try { Read-Bytes $Path } catch { if ($ForSound) { return '' } else { throw } }
	$start = '^[ \t]*"graspmark\.questions\.' + $Name + '"[ \t]*:[ \t]*'
	foreach ($line in (ConvertTo-Text $bytes).Split("`n")) {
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
function Get-Setting([string]$Project, [string]$Name, [string]$Default, [string[]]$Others, [switch]$ForSound) {
	$from = 'project'
	$found = Get-SettingIn (Join-Path $Project '.vscode/settings.json') $Name -ForSound:$ForSound
	if (-not $found) {
		$from = 'user'
		$found = Get-SettingIn (Get-UserSettingsFile) $Name -ForSound:$ForSound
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

# once, twice or off
function Get-Sounds([string]$Project) {
	if ($env:OS -ne 'Windows_NT') { return 'off' }
	return (Get-Setting $Project 'sound' 'once' @('twice', 'off') -ForSound).Split(' ')[-1]
}

$UsualSounds = @{
	soundFile = 'Ring01.wav'
	wakeSoundFile = 'chimes.wav'
	handoffSoundFile = 'Alarm01.wav'
	handoffWakeSoundFile = 'chord.wav'
}

# Plays the file that the user has set, else the sound of Windows, to its end or in the background. The settings of the
# project do not count here, so that a project from a stranger cannot choose what the computer opens.
function Invoke-Sound([string]$Name, [switch]$InBackground) {
	$paths = @("$env:SystemRoot\Media\$($UsualSounds[$Name])")
	$own = (Get-SettingIn (Get-UserSettingsFile) $Name -ForSound).Replace('\\', '\')
	if ($own -match '\A=[a-z]:[\\/].*\.wav\z') { $paths = @($own.Substring(1)) + $paths }
	foreach ($path in $paths) {
		try {
			$player = New-Object Media.SoundPlayer $path
			if ($InBackground) { $player.Play() } else { $player.PlaySync() }
			return
		} catch {
			# The next one, or silence.
		}
	}
}

function Invoke-Sounds([string]$Project, [string]$WakeSound, [string]$Signal) {
	$sounds = Get-Sounds $Project
	if ($sounds -eq 'off') { return }
	if ($sounds -eq 'twice') {
		Invoke-Sound $WakeSound
		Start-Sleep -Seconds 12
	}
	Invoke-Sound $Signal
}

if (-not $Command -or -not $File) { throw 'a command and a file are needed' }
$given = $File
$File = Get-FullPath $File
if (('watch', 'take', 'finish') -ccontains $Command -and -not $Heading) { throw 'the heading is needed' }
if (('take', 'finish') -ccontains $Command -and -not $StateLine) { throw 'the state line is needed' }

switch -CaseSensitive ($Command) {
	'check' { Write-Text (Get-DoneBox (ConvertTo-Text (Read-Bytes $File))) }
	'written' {
		$text = ConvertTo-Text (Read-Bytes $File)
		if (-not (Get-Heading $text)) { throw 'the file has no line that begins with "# "' }
		$box = Get-DoneBox $text
		if ($box -ne 'empty') { throw "the done box has to be empty, but it is: $box" }
		$memory = Get-MemoryPath $File
		[IO.File]::WriteAllText($memory, (Get-Body $text), $Utf8)
		[IO.File]::WriteAllText((Get-MarkerPath $memory), '')
	}
	'watch' {
		$memory = Get-MemoryPath $File
		if (-not (Test-Path -LiteralPath $memory)) { throw 'run "written" first' }
		$last = $null
		$isPausing = $false
		$marker = Get-MarkerPath $memory
		# How many looks are left before the signal. Nothing: no signal.
		$left = $null
		$isFirst = $true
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
			if ($isFirst -and $null -ne $last) {
				$isFirst = $false
				if (Test-Path -LiteralPath $marker) {
					switch (Get-Sounds (Get-Project $File)) {
						'once' { $left = 0 }
						'twice' {
							Invoke-Sound 'wakeSoundFile'
							$left = 12
						}
						'off' { [void](Remove-Marker $marker) }
					}
				}
			}
			if ($left -eq 0) {
				$left = $null
				if (Remove-Marker $marker) { Invoke-Sound 'soundFile' -InBackground }
			} elseif ($null -ne $left) {
				$left--
			}
			Start-Sleep -Seconds 1
		}
	}
	'take' {
		$found = Write-State 1
		$memory = Get-MemoryPath $File
		[IO.File]::Delete((Get-MarkerPath $memory))
		if ($found.IsPaused) {
			Write-Paused $found.Text $memory
			exit 4
		}
		# Only now, so that an answer counts as read only when that worked.
		[IO.File]::WriteAllText($memory, (Get-Body $found.Text), $Utf8)
		Write-Bytes $found.Bytes
	}
	'finish' {
		# The text is not remembered: "watch" shall still notice a correction that Claude has not read.
		if ((Write-State 2).IsPaused) {
			Write-Text "paused: $given"
			exit 4
		}
		Invoke-Sounds (Get-Project $File) 'wakeSoundFile' 'soundFile'
	}
	'settings' {
		if (-not (Test-Path -LiteralPath $File -PathType Container)) { throw 'the project folder does not exist' }
		Write-Text (Get-Setting $File 'askInFile' 'whenUseful' @('always', 'onlyWhenAsked'))
		Write-Text (Get-Setting $File 'folder' '' @())
		Write-Text (Get-Setting $File 'diagrams' 'plantuml' @('images', 'none'))
		Write-Text (Get-Setting $File 'sound' 'once' @('twice', 'off'))
	}
	'handoff' {
		if (-not (Test-Path -LiteralPath $File -PathType Container)) { throw 'the project folder does not exist' }
		Invoke-Sounds $File 'handoffWakeSoundFile' 'handoffSoundFile'
	}
	default { throw "unknown command: $Command" }
}
