package io.github.akrishna87.pakkam.data

import android.graphics.PointF
import io.github.akrishna87.pakkam.pdf.AnnotInfo
import io.github.akrishna87.pakkam.pdf.DeleteAnnotEdit
import io.github.akrishna87.pakkam.pdf.Edit
import io.github.akrishna87.pakkam.pdf.ImageEdit
import io.github.akrishna87.pakkam.pdf.InkEdit
import io.github.akrishna87.pakkam.pdf.MarkupEdit
import io.github.akrishna87.pakkam.pdf.MarkupKind
import io.github.akrishna87.pakkam.pdf.NoteEdit
import io.github.akrishna87.pakkam.pdf.PdfRect
import io.github.akrishna87.pakkam.pdf.ShapeEdit
import io.github.akrishna87.pakkam.pdf.ShapeKind
import io.github.akrishna87.pakkam.pdf.TextEdit
import io.github.akrishna87.pakkam.pdf.WhiteoutEdit
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Pending edits with their undo and redo steps, written as JSON so they can come back after
 * Android stops the app. Pictures are referred to by file name inside the snapshot's folder.
 */
object EditJson {
    data class History(val edits: List<Edit>, val undo: List<List<Edit>>, val redo: List<List<Edit>>)

    /** Every picture file the history uses. */
    fun images(h: History): Set<File> =
        (h.edits + h.undo.flatten() + h.redo.flatten()).filterIsInstance<ImageEdit>().map { it.image }.toSet()

    fun write(h: History, imageName: (File) -> String): String = JSONObject()
        .put("v", 1)
        .put("edits", list(h.edits, imageName))
        .put("undo", JSONArray().apply { h.undo.forEach { put(list(it, imageName)) } })
        .put("redo", JSONArray().apply { h.redo.forEach { put(list(it, imageName)) } })
        .toString()

    fun read(text: String, imageFile: (String) -> File): History {
        val o = JSONObject(text)
        fun steps(a: JSONArray) = (0 until a.length()).map { edits(a.getJSONArray(it), imageFile) }
        return History(edits(o.getJSONArray("edits"), imageFile), steps(o.getJSONArray("undo")), steps(o.getJSONArray("redo")))
    }

    private fun list(edits: List<Edit>, imageName: (File) -> String) = JSONArray().apply { edits.forEach { put(edit(it, imageName)) } }

    private fun edits(a: JSONArray, imageFile: (String) -> File) = (0 until a.length()).map { edit(a.getJSONObject(it), imageFile) }

    private fun rect(r: PdfRect) = JSONArray().put(r.left.toDouble()).put(r.bottom.toDouble()).put(r.right.toDouble()).put(r.top.toDouble())

    private fun rect(a: JSONArray) = PdfRect(f(a, 0), f(a, 1), f(a, 2), f(a, 3))

    private fun rects(rs: List<PdfRect>) = JSONArray().apply { rs.forEach { put(rect(it)) } }

    private fun rects(a: JSONArray) = (0 until a.length()).map { rect(a.getJSONArray(it)) }

    private fun point(p: PointF) = JSONArray().put(p.x.toDouble()).put(p.y.toDouble())

    private fun point(a: JSONArray) = PointF(f(a, 0), f(a, 1))

    private fun f(a: JSONArray, i: Int) = a.getDouble(i).toFloat()

    private fun JSONObject.float(k: String) = getDouble(k).toFloat()

    private fun edit(e: Edit, imageName: (File) -> String): JSONObject {
        val o = JSONObject().put("page", e.page)
        when (e) {
            is MarkupEdit -> o.put("t", "markup").put("kind", e.kind.name).put("rects", rects(e.rects))
                .put("color", e.color).put("text", e.text).put("note", e.note)
            is InkEdit -> o.put("t", "ink").put("color", e.color).put("width", e.width.toDouble()).put("opacity", e.opacity.toDouble())
                .put("strokes", JSONArray().apply {
                    for (s in e.strokes) put(JSONArray().apply { for (p in s) { put(p.x.toDouble()); put(p.y.toDouble()) } })
                })
            is ShapeEdit -> o.put("t", "shape").put("kind", e.kind.name).put("start", point(e.start)).put("end", point(e.end))
                .put("color", e.color).put("width", e.width.toDouble())
            is NoteEdit -> o.put("t", "note").put("at", point(e.at)).put("text", e.text).put("color", e.color)
            is TextEdit -> o.put("t", "text").put("rect", rect(e.rect)).put("text", e.text).put("size", e.sizePt.toDouble())
                .put("color", e.color).put("rotation", e.rotation)
            is ImageEdit -> o.put("t", "image").put("rect", rect(e.rect)).put("image", imageName(e.image))
                .put("rotation", e.rotation).put("label", e.label)
            is WhiteoutEdit -> o.put("t", "whiteout").put("rect", rect(e.rect))
            is DeleteAnnotEdit -> {
                val a = e.annot
                o.put("t", "delete").put("annot", JSONObject()
                    .put("page", a.page).put("index", a.index).put("subtype", a.subtype).put("rect", rect(a.rect))
                    .put("contents", a.contents).put("author", a.author).put("hasColor", a.color != null).put("color", a.color ?: 0)
                    .put("quads", rects(a.quads)))
            }
        }
        return o
    }

    private fun edit(o: JSONObject, imageFile: (String) -> File): Edit {
        val page = o.getInt("page")
        return when (val t = o.getString("t")) {
            "markup" -> MarkupEdit(page, MarkupKind.valueOf(o.getString("kind")), rects(o.getJSONArray("rects")), o.getInt("color"), o.getString("text"), o.optString("note"))
            "ink" -> {
                val a = o.getJSONArray("strokes")
                val strokes = (0 until a.length()).map { i ->
                    val s = a.getJSONArray(i)
                    (0 until s.length() / 2).map { PointF(f(s, 2 * it), f(s, 2 * it + 1)) }
                }
                InkEdit(page, strokes, o.getInt("color"), o.float("width"), o.float("opacity"))
            }
            "shape" -> ShapeEdit(page, ShapeKind.valueOf(o.getString("kind")), point(o.getJSONArray("start")), point(o.getJSONArray("end")), o.getInt("color"), o.float("width"))
            "note" -> NoteEdit(page, point(o.getJSONArray("at")), o.getString("text"), o.getInt("color"))
            "text" -> TextEdit(page, rect(o.getJSONArray("rect")), o.getString("text"), o.float("size"), o.getInt("color"), o.getInt("rotation"))
            "image" -> ImageEdit(page, rect(o.getJSONArray("rect")), imageFile(o.getString("image")), o.getInt("rotation"), o.getString("label"))
            "whiteout" -> WhiteoutEdit(page, rect(o.getJSONArray("rect")))
            "delete" -> {
                val a = o.getJSONObject("annot")
                DeleteAnnotEdit(page, AnnotInfo(
                    a.getInt("page"), a.getInt("index"), a.getString("subtype"), rect(a.getJSONArray("rect")),
                    a.getString("contents"), a.getString("author"), if (a.getBoolean("hasColor")) a.getInt("color") else null,
                    rects(a.getJSONArray("quads")),
                ))
            }
            else -> throw IllegalArgumentException("Unknown edit $t")
        }
    }
}
