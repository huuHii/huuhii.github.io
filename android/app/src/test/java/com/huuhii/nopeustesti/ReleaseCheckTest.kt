package com.huuhii.nopeustesti

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class ReleaseCheckTest {
    @Test fun onlyAppsScriptDeployments() {
        val url = "https://script.google.com/macros/s/test_ID-1/exec"
        assertTrue(ReleaseCheck.valid(url))
        assertFalse(ReleaseCheck.valid("$url?redirect=1"))
        assertFalse(ReleaseCheck.valid(url.replace(".com", ".com.example.org")))
    }

    @Test fun onlyDriveFileIdsAndPositiveBuildNumbers() {
        val data = JSONObject().put("versionCode", 2).put("fileId", "abc_DEFG-12345")
        assertEquals("https://drive.google.com/file/d/abc_DEFG-12345/view", ReleaseCheck.parse(data)?.download)
        assertNull(ReleaseCheck.parse(data.put("versionCode", 0)))
        assertNull(ReleaseCheck.parse(data.put("versionCode", 2).put("fileId", "https://example.org")))
        assertNull(ReleaseCheck.parse(JSONObject().put("ok", true)))
    }
}
