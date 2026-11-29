Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
electronExe = scriptDir & "\node_modules\electron\dist\electron.exe"

If fso.FileExists(electronExe) Then
  WshShell.CurrentDirectory = scriptDir
  WshShell.Run """" & electronExe & """ """ & scriptDir & """", 1, False
Else
  MsgBox "Electron bulunamadi. Lutfen once 'pnpm install' ve 'pnpm build' calistirin.", vbExclamation, "Ajanda"
End If
