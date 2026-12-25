using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Text.RegularExpressions;
[assembly: System.Reflection.AssemblyVersion("1.1.2.0")]
[assembly: System.Reflection.AssemblyFileVersion("1.1.2.0")]
[assembly: System.Reflection.AssemblyProduct("Polka Helper")]

// One request per chrome.runtime.sendNativeMessage. No shell or user-supplied command.
internal static class PolkaExplorer
{
    static bool Supported(string extension)
    {
        return extension != null && Regex.IsMatch(extension, @"\A(docx|xlsx|pptx|pdf|txt|odt|ods|odp|png|jpe?g|webp)\z");
    }

    [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential, CharSet=System.Runtime.InteropServices.CharSet.Unicode)]
    struct FileInfoIcon {
        public IntPtr icon;
        public int index;
        public uint attributes;
        [System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.ByValTStr, SizeConst=260)]
        public string displayName;
        [System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.ByValTStr, SizeConst=80)]
        public string typeName;
    }
    [System.Runtime.InteropServices.DllImport("shell32.dll", CharSet=System.Runtime.InteropServices.CharSet.Unicode)]
    static extern IntPtr SHGetFileInfo(string path, uint attributes, out FileInfoIcon info, uint size, uint flags);
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool DestroyIcon(IntPtr icon);
    static string png;
    static bool IconFor(string ext)
    {
        if (!Supported(ext)) return false;
        FileInfoIcon info;
        // SHGFI_ICON | SHGFI_USEFILEATTRIBUTES. Never inspect a user's file for its icon.
        if (SHGetFileInfo("Polka." + ext, 0x80, out info,
            (uint)System.Runtime.InteropServices.Marshal.SizeOf(typeof(FileInfoIcon)), 0x110) == IntPtr.Zero ||
            info.icon == IntPtr.Zero) return false;
        try {
            using (var icon = System.Drawing.Icon.FromHandle(info.icon))
            using (var bitmap = icon.ToBitmap())
            using (var stream = new MemoryStream()) {
                bitmap.Save(stream, System.Drawing.Imaging.ImageFormat.Png);
                png = Convert.ToBase64String(stream.ToArray());
                return true;
            }
        } finally { DestroyIcon(info.icon); }
    }

    static string LocalFolder(string input)
    {
        if (String.IsNullOrEmpty(input) || input.Length > 259 ||
            !Regex.IsMatch(input, @"^[A-Za-z]:\\") ||
            new DriveInfo(input.Substring(0, 3)).DriveType != DriveType.Fixed)
            return null;
        string path = input.Substring(0, 3);
        string tail = input.Substring(3).TrimEnd('\\');
        if (tail.Length > 0)
        {
            foreach (var part in tail.Split('\\'))
            {
                if (part.Length == 0 || part.EndsWith(".") || part.EndsWith(" ") ||
                    part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
                    Regex.IsMatch(part, @"^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\.|$)", RegexOptions.IgnoreCase))
                    return null;
                path = Path.Combine(path, part);
                var attr = File.GetAttributes(path);
                if ((attr & (FileAttributes.Directory | FileAttributes.ReparsePoint)) != FileAttributes.Directory)
                    return null;
            }
        }
        return Directory.Exists(path) ? path : null;
    }

    static bool LocalFile(string file)
    {
        if (String.IsNullOrEmpty(file) || file.Length > 259 ||
            !Regex.IsMatch(file, @"\A[A-Za-z]:\\") || file.Contains("/")) return false;
        string name = Path.GetFileName(file);
        if (name.Length == 0 || name.EndsWith(".") || name.EndsWith(" ") ||
            name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
            Regex.IsMatch(name, @"^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])\s*(\.|$)|[\u202a-\u202e\u2066-\u2069]", RegexOptions.IgnoreCase)) return false;
        var parent = LocalFolder(Path.GetDirectoryName(file));
        return parent != null && String.Equals(Path.Combine(parent,name),file,StringComparison.Ordinal) &&
            File.Exists(file) && (File.GetAttributes(file) & (FileAttributes.Directory | FileAttributes.ReparsePoint)) == 0;
    }

    // Chrome's drop event provides names and metadata, not full paths.
    // Match a complete Explorer selection locally, never return unrelated items.
    static string dropReply;
    public sealed class DropItem {
        public string name { get; set; }
        public bool directory { get; set; }
        public long size { get; set; }
        public long modified { get; set; }
    }

    // The desktop is a separate Shell view, not an enumerated Explorer window.
    static object DesktopView(dynamic windows)
    {
        const int SWC_DESKTOP = 8, SWFO_NEEDDISPATCH = 1;
        object location = 0, root = null;
        int hwnd = 0;
        return windows.FindWindowSW(ref location, ref root, SWC_DESKTOP, ref hwnd, SWFO_NEEDDISPATCH);
    }

    static IEnumerable<string[]> Selections(int count)
    {
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"));
        dynamic windows = shell.Windows();
        int length = windows.Count;
        for (int i = -1; i < length; i++) {
            string[] paths = new string[count];
            try {
                dynamic win = i < 0 ? DesktopView(windows) : windows.Item(i);
                if (win == null) continue;
                if (i >= 0 && !String.Equals(Path.GetFileName((string)win.FullName),"explorer.exe",StringComparison.OrdinalIgnoreCase)) continue;
                dynamic selected = win.Document.SelectedItems();
                if (selected.Count != count) continue;
                for (int n = 0; n < count; n++) paths[n] = selected.Item(n).Path;
            } catch (Exception) { continue; }
            yield return paths;
        }
    }

    static bool MatchDrop(DropItem[] expected, IEnumerable<string[]> selections)
    {
        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var item in expected) {
            if (item == null || String.IsNullOrEmpty(item.name) || item.name.Length > 255 ||
                item.name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 || !names.Add(item.name)) return false;
        }
        string[] match = null;
        foreach (var paths in selections) {
            if (paths.Length != expected.Length) continue;
            try {
                var selected = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
                foreach (string path in paths) {
                    if (String.IsNullOrEmpty(path) || path.Length > 259 || !Regex.IsMatch(path,@"\A[A-Za-z]:\\")) break;
                    var name = Path.GetFileName(path);
                    if (!names.Contains(name) || selected.ContainsKey(name)) break;
                    selected.Add(name,path);
                }
                if (selected.Count != expected.Length) continue;
                var checkedPaths = new List<string>();
                foreach (var item in expected) {
                    string path = selected[item.name];
                    if (item.directory) {
                        if (LocalFolder(path) == null) break;
                    } else {
                        if (!LocalFile(path)) break;
                        var info = new FileInfo(path);
                        if (item.size != info.Length || item.modified != (info.LastWriteTimeUtc.Ticks - 621355968000000000L)/10000L) break;
                    }
                    checkedPaths.Add(path);
                }
                if (checkedPaths.Count != expected.Length) continue;
                if (match != null) {
                    for (int i = 0; i < match.Length; i++)
                        if (!String.Equals(match[i],checkedPaths[i],StringComparison.OrdinalIgnoreCase)) return false;
                }
                match = checkedPaths.ToArray();
            } catch (Exception) { continue; }
        }
        if (match == null) return false;
        var items = new List<object>();
        for (int i=0; i<match.Length; i++) items.Add(new {path=match[i],directory=expected[i].directory});
        dropReply = new JavaScriptSerializer().Serialize(new {ok=true,items});
        return true;
    }

    static bool Handle()
    {
        using (var reader = new BinaryReader(Console.OpenStandardInput()))
        {
            int size = reader.ReadInt32();
            if (size <= 0 || size > 196608) return false;
            var bytes = reader.ReadBytes(size);
            if (bytes.Length != size) return false;
            var request = new JavaScriptSerializer { MaxJsonLength = 196608, RecursionLimit = 3 }
                .Deserialize<Dictionary<string,string>>(new UTF8Encoding(false,true).GetString(bytes));
            if (request["action"] == "ping") return request.Count == 1;
            if (request.Count != 2) return false;
            if (request["action"] == "resolveDrop") {
                var items = new JavaScriptSerializer { MaxJsonLength=196608, RecursionLimit=5 }
                    .Deserialize<DropItem[]>(request["selection"]);
                return items != null && items.Length > 0 && items.Length <= 100 &&
                    MatchDrop(items, Selections(items.Length));
            }
            if (size > 4096) return false;
            if (request["action"] == "reveal") {
                string file = request["path"];
                if (!LocalFile(file)) return false;
                var win = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
                using (var process = Process.Start(new ProcessStartInfo {
                    FileName = Path.Combine(win,"explorer.exe"),
                    Arguments = "/select,\""+file+"\"",
                    WorkingDirectory = win, UseShellExecute = false
                })) return process != null;
            }
            if (request["action"] == "icon") return IconFor(request["extension"]);
            if (request["action"] == "document") {
                string file = request["path"];
                if (!LocalFile(file) || !Supported(Path.GetExtension(file).TrimStart('.').ToLowerInvariant())) return false;
                Process.Start(new ProcessStartInfo {
                    FileName = file, Verb = "open", UseShellExecute = true,
                    WorkingDirectory = Environment.GetFolderPath(Environment.SpecialFolder.Windows)
                });
                return true;
            }
            if (request["action"] != "open") return false;
            var path = LocalFolder(request["path"]);
            if (path == null) return false;
            var windows = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
            // Avoid a trailing backslash before the closing quote for drive roots.
            if (path.Length == 3) path += ".";
            using (var process = Process.Start(new ProcessStartInfo {
                FileName = Path.Combine(windows,"explorer.exe"),
                Arguments = "\"" + path + "\"",
                WorkingDirectory = windows,
                UseShellExecute = false
            })) return process != null;
        }
    }

    [STAThread]
    static void Main()
    {
        bool ok = false;
        try { ok = Handle(); } catch (Exception) { }
        var reply = Encoding.UTF8.GetBytes(ok && dropReply != null ? dropReply : ok && png != null ?
            "{\"ok\":true,\"png\":\"" + png + "\"}" : ok ? "{\"ok\":true}" : "{\"ok\":false}");
        using (var writer = new BinaryWriter(Console.OpenStandardOutput()))
        {
            writer.Write(reply.Length);
            writer.Write(reply);
        }
    }
}
