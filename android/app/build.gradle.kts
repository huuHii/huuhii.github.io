plugins {
    id("com.android.application") version "9.3.1"
}

val iconResources = layout.buildDirectory.dir("generated/iconResources")
val copyGameIcon = tasks.register<Sync>("copyGameIcon") {
    from("../../nopeustesti/assets/icon.png")
    into(iconResources.map { it.dir("drawable-nodpi") })
    rename { "game_icon.png" }
}

android {
    namespace = "com.huuhii.nopeustesti"
    compileSdk {
        version = release(37) { minorApiLevel = 1 }
    }
    defaultConfig {
        minSdk = 30
        targetSdk = 37
        versionCode = 3
        versionName = "v3112.1551"
        val endpoint = rootProject.file("update-url.txt")
        val url = if (endpoint.exists()) endpoint.readText().trim() else ""
        require(url.isEmpty() || url.matches(Regex("https://script[.]google[.]com/macros/s/[A-Za-z0-9_-]+/exec")))
        buildConfigField("String", "UPDATE_URL", "\"$url\"")
    }
    buildFeatures { buildConfig = true }
    buildTypes {
        debug { applicationIdSuffix = ".debug" }
    }
    sourceSets["main"].assets.directories.add("../../nopeustesti")
    sourceSets["main"].res.directories.add(iconResources.get().asFile.path)
    androidResources {
        ignoreAssetsPattern = "!.svn:!.git:.*:*.gs:scroll-test.html:!*~"
    }
}

tasks.named("preBuild") { dependsOn(copyGameIcon) }

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
