package io.github.akrishna87.pakkam.ui

import android.app.Application
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewModelScope
import io.github.akrishna87.pakkam.data.Files
import io.github.akrishna87.pakkam.data.RecentFile
import io.github.akrishna87.pakkam.data.Recents
import io.github.akrishna87.pakkam.data.Settings
import io.github.akrishna87.pakkam.data.Signatures
import io.github.akrishna87.pakkam.pdf.PdfDoc
import io.github.akrishna87.pakkam.pdf.WrongPasswordException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

/** Where the app is. The last entry of [AppViewModel.stack] is on screen. */
sealed interface Screen {
    data object Home : Screen
    data object Viewer : Screen
    data object Reading : Screen
    data class Tool(val tool: ToolKind) : Screen
    data object Merge : Screen
    data class Images(val camera: Boolean) : Screen
    data object Scan : Screen
}

/** The document tools, each with its own screen. */
enum class ToolKind(val title: String, val blurb: String) {
    ORGANIZE("Organize pages", "Reorder, turn, delete, insert or extract pages"),
    COMPRESS("Compress PDF", "Make the file smaller to share"),
    PROTECT("Protect with password", "Lock the PDF, or remove a password"),
    SPLIT("Split PDF", "Save page ranges as separate files"),
    EXPORT("Export PDF", "Save as Word, text or pictures"),
    WATERMARK("Add watermark", "Stamp text across every page"),
    PAGE_NUMBERS("Add page numbers", "Number the pages in a corner"),
    FILL_FORM("Fill in form", "Type into the form's fields"),
    FLATTEN("Flatten", "Make comments and form entries permanent"),
    INFO("Document properties", "Title, author and file details"),
}

data class PasswordRequest(val uri: Uri, val name: String, val tool: ToolKind?, val wrong: Boolean)

class AppViewModel(app: Application, private val saved: SavedStateHandle) : AndroidViewModel(app) {
    val context: Application get() = getApplication()
    val recentsStore = Recents(app)
    val settings = Settings(app)
    val signatures = Signatures(app)
    val dictionary by lazy { io.github.akrishna87.pakkam.data.Dictionary(app) }
    /** The document scanner's pages, kept here so they survive the screen turning. */
    val scan = ScanSession()

    val stack = mutableStateListOf<Screen>(Screen.Home)
    var recents by mutableStateOf(recentsStore.all())
        private set
    var session by mutableStateOf<DocSession?>(null)
        private set
    /** When set, a blocking progress card is shown with this text. */
    var busy by mutableStateOf<String?>(null)
    var passwordRequest by mutableStateOf<PasswordRequest?>(null)
    /** The toolbar the next opened document starts with (Fill & Sign from Home). */
    var startMode by mutableStateOf<ViewerMode?>(null)

    private val messages = Channel<String>(Channel.BUFFERED)
    val messageFlow = messages.receiveAsFlow()

    fun say(text: String) {
        messages.trySend(text)
    }

    fun go(screen: Screen) {
        stack.add(screen)
    }

    fun back() {
        if (stack.size > 1) {
            val top = stack.removeAt(stack.lastIndex)
            if (top == Screen.Viewer) closeSession()
        }
    }

    /** Closes the open document and goes back to where it was opened from (Home). */
    fun leaveDocument() {
        while (stack.size > 1) {
            val top = stack.removeAt(stack.lastIndex)
            if (top == Screen.Viewer) {
                closeSession()
                break
            }
        }
    }

    fun refreshRecents() {
        recents = recentsStore.all()
    }

    /** Opens a document, asking for its password when needed, then shows it (or a tool for it). */
    /** A file another app asked to open while the one open here has unsaved changes. */
    var pendingShared by mutableStateOf<Uri?>(null)

    fun open(uri: Uri, tool: ToolKind? = null, password: String? = null, picked: Boolean = false, shared: Boolean = false, discardOpen: Boolean = false) {
        // Opening from another app replaces the document here: ask first if it has unsaved work.
        val current = session
        if (shared && !discardOpen && current != null && (current.dirty || current.edits.isNotEmpty())) {
            pendingShared = uri
            return
        }
        viewModelScope.launch {
            busy = "Opening…"
            var work: File? = null
            var uri = uri
            try {
                if (picked) Files.keepAccess(context, uri)
                val name = withContext(Dispatchers.IO) { Files.displayName(context, uri) }
                work = withContext(Dispatchers.IO) { Files.copyToWork(context, uri) }
                // A file shared from another app can be read only now: keep a copy, so Recent can open it again.
                if (shared && !Files.keepsAccess(context, uri)) {
                    val sharedUri = uri
                    uri = withContext(Dispatchers.IO) { Files.keepReceived(context, work!!, name) }
                    recentsStore.remove(sharedUri.toString())
                }
                val doc = try {
                    PdfDoc.open(work, password)
                } catch (e: WrongPasswordException) {
                    work.delete()
                    passwordRequest = PasswordRequest(uri, name, tool, wrong = password != null)
                    return@launch
                }
                closeSession()
                val s = DocSession(context, uri, name, password, work, doc)
                s.canWriteBack = withContext(Dispatchers.IO) { Files.canWrite(context, uri) }
                session = s
                val old = recentsStore.get(uri.toString())
                recentsStore.put(
                    RecentFile(
                        uri = uri.toString(),
                        name = name,
                        size = work.length(),
                        pages = doc.pageCount,
                        lastPage = old?.lastPage?.coerceIn(0, (doc.pageCount - 1).coerceAtLeast(0)) ?: 0,
                        opened = System.currentTimeMillis(),
                        starred = old?.starred ?: false,
                        bookmarks = old?.bookmarks ?: emptyList(),
                    ),
                )
                refreshRecents()
                // One document at a time: drop any previous viewer or tool screens.
                while (stack.size > 1) stack.removeAt(stack.lastIndex)
                stack.add(Screen.Viewer)
                if (tool != null) {
                    stack.add(Screen.Tool(tool))
                } else if (startMode == null && settings.opensInReadingMode(uri.toString())) {
                    // Last read as a book: open as a book again, with page view underneath.
                    stack.add(Screen.Reading)
                }
                launch { s.refreshAnnotations() }
            } catch (e: Exception) {
                work?.delete()
                // Fill & Sign from Home was for this file; don't let it carry over to the next one opened.
                startMode = null
                android.util.Log.w("Pakkam", "Couldn't open $uri", e)
                val old = recentsStore.get(uri.toString())
                if (old != null && uri.scheme == "content" && (e is SecurityException || e is java.io.FileNotFoundException || e.message.orEmpty().contains("content provider", ignoreCase = true))) {
                    // A link from another app that has run out: say so plainly and take it off the list.
                    recentsStore.remove(uri.toString())
                    refreshRecents()
                    say("“${old.name}” came from another app and can't be opened from here any more. Open it again from that app.")
                } else {
                    say(e.message ?: "This file couldn't be opened")
                }
            } finally {
                busy = null
            }
        }
    }

    fun closeSession() {
        val s = session ?: return
        session = null
        s.close()
        clearRecovery()
    }

    // ---- Coming back after Android stopped the app in the background ----

    /** The newest recovery folder being written, so older ones can be tidied away. */
    @Volatile
    private var recoveryPath: String? = null

    private fun recoveryDir() = File(context.filesDir, "recovery").apply { mkdirs() }

    /**
     * Called when the app goes to the background. Android may end the process while it's there;
     * this notes what was open (kept by Android with the app's task) and writes a folder with the
     * changed working copy and the pending edits with their undo and redo steps, so [restore]
     * can bring it all back as it was.
     */
    fun snapshot() {
        val s = session
        if (s == null) {
            clearRecovery()
            return
        }
        saved[R_URI] = s.uri.toString()
        saved[R_NAME] = s.name
        saved[R_PASSWORD] = s.password
        saved[R_READING] = Screen.Reading in stack
        saved[R_DIRTY] = s.dirty
        val history = s.history()
        if (!s.dirty && history.edits.isEmpty() && history.undo.isEmpty() && history.redo.isEmpty()) {
            // Nothing unsaved and nothing to undo: the original file is enough.
            saved.remove<String>(R_FILE)
            recoveryPath = null
            return
        }
        val root = recoveryDir()
        val dir = File(root, java.util.UUID.randomUUID().toString())
        saved[R_FILE] = dir.path
        recoveryPath = dir.path
        val src = s.workFile
        val dirty = s.dirty
        viewModelScope.launch(Dispatchers.IO + kotlinx.coroutines.NonCancellable) {
            try {
                dir.mkdirs()
                // The working copy only when it differs from the original.
                if (dirty) {
                    val tmp = File(dir, "doc.pdf.part")
                    src.copyTo(tmp, overwrite = true)
                    if (!tmp.renameTo(File(dir, "doc.pdf"))) throw java.io.IOException("Couldn't keep the copy")
                }
                val names = HashMap<File, String>()
                for ((i, f) in io.github.akrishna87.pakkam.data.EditJson.images(history).withIndex()) {
                    val name = "image-$i.${f.extension.ifEmpty { "png" }}"
                    if (f.isFile) f.copyTo(File(dir, name), overwrite = true)
                    names[f] = name
                }
                val json = io.github.akrishna87.pakkam.data.EditJson.write(history) { names[it] ?: it.name }
                val tmp = File(dir, "edits.json.part")
                tmp.writeText(json)
                tmp.renameTo(File(dir, "edits.json"))
            } catch (e: Exception) {
                android.util.Log.w("Pakkam", "Couldn't keep a recovery copy", e)
            }
            val keep = recoveryPath
            root.listFiles()?.forEach { f -> if (f.path != keep) f.deleteRecursively() }
        }
    }

    private fun clearRecovery() {
        for (k in listOf(R_URI, R_NAME, R_PASSWORD, R_READING, R_FILE, R_DIRTY)) saved.remove<Any>(k)
        recoveryPath = null
        recoveryDir().listFiles()?.forEach { it.deleteRecursively() }
    }

    /** Reopens the document that was open when Android stopped the app, with its changes and undo steps. */
    private fun restore() {
        val uriText = saved.get<String>(R_URI) ?: run {
            // A fresh start: copies left from an earlier run (the app was swiped away) aren't needed.
            recoveryDir().listFiles()?.forEach { it.deleteRecursively() }
            return
        }
        val name = saved.get<String>(R_NAME) ?: return
        val password = saved.get<String>(R_PASSWORD)
        val reading = saved.get<Boolean>(R_READING) == true
        val dir = saved.get<String>(R_FILE)?.let { File(it) }?.takeIf { it.isDirectory }
        val copy = dir?.let { File(it, "doc.pdf") }?.takeIf { it.isFile && it.length() > 0 }
        val editsFile = dir?.let { File(it, "edits.json") }?.takeIf { it.isFile }
        recoveryPath = dir?.path
        viewModelScope.launch {
            busy = "Reopening…"
            var work: File? = null
            try {
                val uri = Uri.parse(uriText)
                work = withContext(Dispatchers.IO) {
                    if (copy != null) Files.newWorkFile(context).also { copy.copyTo(it, overwrite = true) }
                    else Files.copyToWork(context, uri)
                }
                val doc = withContext(Dispatchers.IO) { PdfDoc.open(work, password) }
                val s = DocSession(context, uri, name, password, work, doc)
                s.dirty = copy != null && saved.get<Boolean>(R_DIRTY) != false
                // Pending edits and their undo steps; pictures get fresh private copies.
                val history = editsFile?.let { f ->
                    withContext(Dispatchers.IO) {
                        try {
                            val copies = HashMap<String, File>()
                            io.github.akrishna87.pakkam.data.EditJson.read(f.readText()) { n ->
                                copies.getOrPut(n) {
                                    val from = File(f.parentFile, n)
                                    if (from.isFile) Files.newWorkFile(context, from.extension.ifEmpty { "png" }).also { from.copyTo(it, overwrite = true) } else from
                                }
                            }
                        } catch (e: Exception) {
                            android.util.Log.w("Pakkam", "Couldn't read the saved edits", e)
                            null
                        }
                    }
                }
                if (history != null) s.restoreHistory(history)
                s.canWriteBack = withContext(Dispatchers.IO) { Files.canWrite(context, uri) }
                session = s
                while (stack.size > 1) stack.removeAt(stack.lastIndex)
                stack.add(Screen.Viewer)
                if (reading) stack.add(Screen.Reading)
                launch { s.refreshAnnotations() }
                if (s.dirty || s.edits.isNotEmpty()) say("Your unsaved changes to “$name” are back. Save to keep them.")
            } catch (e: Exception) {
                android.util.Log.w("Pakkam", "Couldn't reopen $uriText", e)
                work?.delete()
                clearRecovery()
                say("“$name” couldn't be reopened. Open it again from Recent.")
            } finally {
                busy = null
            }
        }
    }

    fun rememberPage(page: Int) {
        val s = session ?: return
        recentsStore.update(s.uri.toString()) { it.copy(lastPage = page) }
    }

    fun toggleBookmark(page: Int) {
        val s = session ?: return
        recentsStore.update(s.uri.toString()) {
            it.copy(bookmarks = if (page in it.bookmarks) it.bookmarks - page else (it.bookmarks + page).sorted())
        }
        refreshRecents()
    }

    fun bookmarks(): List<Int> = session?.let { s -> recents.firstOrNull { it.uri == s.uri.toString() }?.bookmarks } ?: emptyList()

    /** Runs [work] with a progress card, reporting failures as a message. */
    fun <T> task(label: String, work: suspend () -> T, done: (T) -> Unit = {}) {
        viewModelScope.launch {
            busy = label
            try {
                val r = work()
                done(r)
            } catch (e: OutOfMemoryError) {
                say("Not enough memory for this file")
            } catch (e: Exception) {
                android.util.Log.w("Pakkam", "$label failed", e)
                say(e.message?.takeIf { it.isNotBlank() } ?: "Something went wrong")
            } finally {
                busy = null
            }
        }
    }

    override fun onCleared() {
        closeSession()
    }

    init {
        restore()
    }
}

@Composable
fun PakkamRoot(vm: AppViewModel) {
    val snackbar = remember { SnackbarHostState() }
    LaunchedEffect(Unit) {
        vm.messageFlow.collect { snackbar.showSnackbar(it) }
    }
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        val screen = vm.stack.last()
        val session = vm.session
        BackHandler(enabled = vm.stack.size > 1 && screen != Screen.Viewer) { vm.back() }
        when (screen) {
            Screen.Home -> HomeScreen(vm)
            Screen.Viewer -> if (session != null) ViewerScreen(vm, session) else LaunchedEffect(Unit) { vm.back() }
            Screen.Reading -> if (session != null) ReadingScreen(vm, session) else LaunchedEffect(Unit) { vm.back() }
            is Screen.Tool -> if (session != null) ToolScreen(vm, session, screen.tool) else LaunchedEffect(Unit) { vm.back() }
            Screen.Merge -> MergeScreen(vm)
            is Screen.Images -> ImagesToPdfScreen(vm, screen.camera)
            Screen.Scan -> ScanScreen(vm)
        }
        // While something is being saved or worked out, Back waits: leaving would pull the
        // document out from under the work (and a tool finishing would then close it).
        BackHandler(enabled = vm.busy != null) {}

        // In page view, messages sit above the page number and the Undo / Redo buttons, never over them.
        SnackbarHost(snackbar, Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = if (screen == Screen.Viewer) 136.dp else 72.dp))

        vm.pendingShared?.let { incoming ->
            val current = vm.session
            AlertDialog(
                onDismissRequest = { vm.pendingShared = null },
                title = { Text("Save your changes first?") },
                text = { Text("“${current?.name ?: "This document"}” has changes that aren't saved. Opening the new file closes it.") },
                confirmButton = {
                    if (current != null && current.canWriteBack) {
                        TextButton(onClick = {
                            vm.pendingShared = null
                            vm.task("Saving…", {
                                current.applyEdits()
                                withContext(Dispatchers.IO) { Files.writeTo(vm.context, current.workFile, current.uri) }
                                current.saved()
                            }) { vm.open(incoming, shared = true) }
                        }) { Text("Save and open") }
                    }
                },
                dismissButton = {
                    Row {
                        TextButton(onClick = { vm.pendingShared = null }) { Text("Cancel") }
                        TextButton(onClick = {
                            vm.pendingShared = null
                            vm.open(incoming, shared = true, discardOpen = true)
                        }) { Text("Don't save") }
                    }
                },
            )
        }
        vm.busy?.let { BusyCard(it) }
        vm.passwordRequest?.let { req ->
            PasswordDialog(
                name = req.name,
                wrong = req.wrong,
                onDismiss = {
                    vm.passwordRequest = null
                    vm.startMode = null
                },
                onSubmit = { pw ->
                    vm.passwordRequest = null
                    vm.open(req.uri, req.tool, pw)
                },
            )
        }
    }
}

@Composable
fun BusyCard(label: String) {
    Box(
        Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.35f))
            // Swallow touches while working.
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) {},
        contentAlignment = Alignment.Center,
    ) {
        Card(Modifier.widthIn(max = 320.dp).padding(24.dp)) {
            Column(Modifier.padding(24.dp).fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
                CircularProgressIndicator()
                Text(label, style = MaterialTheme.typography.bodyLarge)
            }
        }
    }
}

@Composable
fun PasswordDialog(name: String, wrong: Boolean, onDismiss: () -> Unit, onSubmit: (String) -> Unit) {
    var pw by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Password needed") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(if (wrong) "That password didn't open “$name”. Try again." else "“$name” is protected. Type its password to open it.")
                OutlinedTextField(
                    value = pw,
                    onValueChange = { pw = it },
                    label = { Text("Password") },
                    singleLine = true,
                    isError = wrong,
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                )
            }
        },
        confirmButton = { TextButton(onClick = { onSubmit(pw) }, enabled = pw.isNotEmpty()) { Text("Open") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

private const val R_URI = "recover.uri"
private const val R_NAME = "recover.name"
private const val R_PASSWORD = "recover.password"
private const val R_READING = "recover.reading"
private const val R_FILE = "recover.file"
private const val R_DIRTY = "recover.dirty"
