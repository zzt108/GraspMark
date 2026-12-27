# Runs a program on a Windows desktop of its own, so that its windows neither show up on the desktop of the
# person who works here nor take the focus away. What the program starts comes to the same desktop.
# The exit code is the one of the program. The desktop goes away with its last program.
param([Parameter(Mandatory)][string]$CommandLine)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;

public static class OwnDesktop {
	[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
	struct StartupInfo {
		public int size; public string reserved; public string desktop; public string title;
		public int x, y, width, height, columns, rows, fill, flags;
		public short show, reservedSize; public IntPtr reservedBytes;
		public IntPtr input, output, error;
	}
	[StructLayout(LayoutKind.Sequential)]
	struct ProcessInformation { public IntPtr process, thread; public int processId, threadId; }

	[DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
	static extern IntPtr CreateDesktopW(string name, IntPtr device, IntPtr mode, int flags, uint access, IntPtr security);
	[DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
	static extern bool CreateProcessW(string application, System.Text.StringBuilder commandLine, IntPtr processSecurity,
		IntPtr threadSecurity, bool inheritHandles, uint flags, IntPtr environment, string folder,
		ref StartupInfo startup, out ProcessInformation created);
	[DllImport("kernel32.dll")] static extern IntPtr GetStdHandle(int which);
	[DllImport("kernel32.dll")] static extern bool SetHandleInformation(IntPtr handle, int mask, int flags);
	[DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr handle, uint milliseconds);
	[DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr process, out int code);

	public static int Run(string name, string commandLine) {
		const uint allAccess = 0x000F01FF;
		if (CreateDesktopW(name, IntPtr.Zero, IntPtr.Zero, 0, allAccess, IntPtr.Zero) == IntPtr.Zero) throw new Win32Exception();
		var startup = new StartupInfo { desktop = name, flags = 0x100 };
		startup.size = Marshal.SizeOf(startup);
		startup.input = GetStdHandle(-10);
		startup.output = GetStdHandle(-11);
		startup.error = GetStdHandle(-12);
		foreach (var handle in new[] { startup.input, startup.output, startup.error }) SetHandleInformation(handle, 1, 1);
		ProcessInformation created;
		const uint noConsoleWindow = 0x08000000;
		if (!CreateProcessW(null, new System.Text.StringBuilder(commandLine), IntPtr.Zero, IntPtr.Zero, true,
			noConsoleWindow, IntPtr.Zero, null, ref startup, out created)) throw new Win32Exception();
		WaitForSingleObject(created.process, 0xFFFFFFFF);
		int code;
		GetExitCodeProcess(created.process, out code);
		return code;
	}
}
'@
exit [OwnDesktop]::Run("graspmark-tests-$PID", $CommandLine)
