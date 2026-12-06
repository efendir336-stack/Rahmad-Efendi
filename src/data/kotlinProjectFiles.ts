import JSZip from 'jszip';

export interface KotlinProjectFile {
  path: string;
  label: string;
  category: 'Konfigurasi' | 'Database SQLite (Room)' | 'AI & Ekspor' | 'UI Jetpack Compose';
  language: 'kotlin' | 'xml' | 'markdown';
  content: string;
}

export const KOTLIN_PROJECT_FILES: KotlinProjectFile[] = [
  {
    path: 'README.md',
    label: 'README.md',
    category: 'Konfigurasi',
    language: 'markdown',
    content: `# RaportKu 5 — Android Native (Kotlin + Jetpack Compose + SQLite Room)

Aplikasi Pembuatan Raport SD Kelas 5 Kurikulum Merdeka Pendekatan Deep Learning (Pembelajaran Mendalam).

## Fitur Utama
- **Offline-First SQLite (Room)**: CRUD lengkap Profil Siswa, Mata Pelajaran Fase C Kelas 5, Nilai Formatif/Sumatif, Observasi Deep Learning (Mindful, Meaningful, Joyful & 8 Dimensi Profil Lulusan), dan Cache Analisis AI.
- **Integrasi AI Otomatis (Online)**: Menggunakan Gemini API untuk analisis perkembangan belajar siswa dan pembuatan deskripsi capaian kompetensi otomatis.
- **Ekspor PDF & Excel**: Cetak raport resmi PDF via Android \`PdfDocument\` dan ekspor leger Excel (\`.xlsx\`) siap buka di Microsoft Excel / Google Sheets.
- **UI Jetpack Compose Material 3**: Desain responsif untuk ponsel dan tablet guru.

## Cara Menjalankan di Android Studio
1. Ekstrak file ZIP ini dan buka di **Android Studio Ladybug / Meerkat** atau lebih baru.
2. Tambahkan \`GEMINI_API_KEY=...\` pada file \`local.properties\`.
3. Sinkronkan Gradle dan jalankan pada emulator atau perangkat Android (minSdk 26).
`,
  },
  {
    path: 'app/build.gradle.kts',
    label: 'app/build.gradle.kts',
    category: 'Konfigurasi',
    language: 'kotlin',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

android {
    namespace = "id.raportku.kelas5"
    compileSdk = 35

    defaultConfig {
        applicationId = "id.raportku.kelas5"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        val geminiKey = project.findProperty("GEMINI_API_KEY")?.toString() ?: ""
        buildConfigField("String", "GEMINI_API_KEY", "\\"$\{geminiKey}\\"")
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.02.00")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.navigation:navigation-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")

    // SQLite Lokal via Room
    val roomVersion = "2.6.1"
    implementation("androidx.room:room-runtime:$roomVersion")
    implementation("androidx.room:room-ktx:$roomVersion")
    ksp("androidx.room:room-compiler:$roomVersion")

    // Coroutines & Networking untuk Gemini API (Online)
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.json:json:20240303")

    // Ekspor Excel (.xlsx)
    implementation("org.apache.poi:poi-ooxml:5.2.5")
}
`,
  },
  {
    path: 'app/src/main/java/id/raportku/kelas5/data/local/Entities.kt',
    label: 'Entities.kt',
    category: 'Database SQLite (Room)',
    language: 'kotlin',
    content: `package id.raportku.kelas5.data.local

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(tableName = "siswa")
data class SiswaEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val nis: String,
    val nisn: String,
    val namaLengkap: String,
    val jenisKelamin: String, // "L" atau "P"
    val tempatLahir: String,
    val tanggalLahir: String,
    val agama: String,
    val namaOrangTua: String,
    val alamat: String,
    val sakit: Int = 0,
    val izin: Int = 0,
    val alpha: Int = 0,
    val ekstrakurikuler: String = "",
    val catatanWaliKelas: String = ""
)

@Entity(tableName = "mata_pelajaran")
data class MataPelajaranEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val kode: String,
    val nama: String,
    val kelompok: String, // "Wajib" atau "Muatan Lokal"
    val kktp: Int = 75,
    val tujuanPembelajaranJson: String = "[]",
    val urutan: Int = 1
)

@Entity(
    tableName = "nilai",
    foreignKeys = [
        ForeignKey(
            entity = SiswaEntity::class,
            parentColumns = ["id"],
            childColumns = ["siswaId"],
            onDelete = ForeignKey.CASCADE
        ),
        ForeignKey(
            entity = MataPelajaranEntity::class,
            parentColumns = ["id"],
            childColumns = ["mapelId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index(value = ["siswaId", "mapelId"], unique = true)]
)
data class NilaiEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val siswaId: Long,
    val mapelId: Long,
    val formatif1: Int,
    val formatif2: Int,
    val formatif3: Int,
    val sumatifLingkup: Int,
    val sumatifAkhir: Int,
    val nilaiAkhir: Int,
    val deskripsiCapaian: String,
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "deep_learning",
    foreignKeys = [
        ForeignKey(
            entity = SiswaEntity::class,
            parentColumns = ["id"],
            childColumns = ["siswaId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index(value = ["siswaId"], unique = true)]
)
data class DeepLearningEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val siswaId: Long,
    val berkesadaran: Int = 3,
    val bermakna: Int = 3,
    val menggembirakan: Int = 3,
    val keimanan: Int = 3,
    val kewargaan: Int = 3,
    val penalaranKritis: Int = 3,
    val kreativitas: Int = 3,
    val kolaborasi: Int = 3,
    val kemandirian: Int = 3,
    val kesehatan: Int = 3,
    val komunikasi: Int = 3,
    val catatanObservasi: String = "",
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "ai_analisis",
    foreignKeys = [
        ForeignKey(
            entity = SiswaEntity::class,
            parentColumns = ["id"],
            childColumns = ["siswaId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index(value = ["siswaId"], unique = true)]
)
data class AiAnalisisEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val siswaId: Long,
    val ringkasan: String,
    val kekuatanUtamaJson: String,
    val areaPenguatanJson: String,
    val strategiMindful: String,
    val strategiMeaningful: String,
    val strategiJoyful: String,
    val catatanWaliKelas: String,
    val rekomendasiOrangTua: String,
    val createdAt: Long = System.currentTimeMillis()
)
`,
  },
  {
    path: 'app/src/main/java/id/raportku/kelas5/data/local/RaportDao.kt',
    label: 'RaportDao.kt',
    category: 'Database SQLite (Room)',
    language: 'kotlin',
    content: `package id.raportku.kelas5.data.local

import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Dao
interface RaportDao {

    // --- CRUD Siswa ---
    @Query("SELECT * FROM siswa ORDER BY namaLengkap ASC")
    fun observeAllSiswa(): Flow<List<SiswaEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSiswa(siswa: SiswaEntity): Long

    @Delete
    suspend fun deleteSiswa(siswa: SiswaEntity)

    // --- CRUD Mata Pelajaran ---
    @Query("SELECT * FROM mata_pelajaran ORDER BY urutan ASC, nama ASC")
    fun observeAllMapel(): Flow<List<MataPelajaranEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertMapel(mapel: MataPelajaranEntity): Long

    @Delete
    suspend fun deleteMapel(mapel: MataPelajaranEntity)

    // --- CRUD Nilai ---
    @Query("SELECT * FROM nilai WHERE siswaId = :siswaId")
    fun observeNilaiBySiswa(siswaId: Long): Flow<List<NilaiEntity>>

    @Query("SELECT * FROM nilai")
    fun observeAllNilai(): Flow<List<NilaiEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertNilai(nilai: NilaiEntity): Long

    @Query("DELETE FROM nilai WHERE siswaId = :siswaId AND mapelId = :mapelId")
    suspend fun deleteNilai(siswaId: Long, mapelId: Long)

    // --- Deep Learning & Cache Analisis AI (Offline-ready) ---
    @Query("SELECT * FROM deep_learning WHERE siswaId = :siswaId LIMIT 1")
    fun observeDeepLearning(siswaId: Long): Flow<DeepLearningEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDeepLearning(data: DeepLearningEntity)

    @Query("SELECT * FROM ai_analisis WHERE siswaId = :siswaId LIMIT 1")
    fun observeAiAnalisis(siswaId: Long): Flow<AiAnalisisEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAiAnalisis(analisis: AiAnalisisEntity)
}
`,
  },
  {
    path: 'app/src/main/java/id/raportku/kelas5/data/local/RaportDatabase.kt',
    label: 'RaportDatabase.kt',
    category: 'Database SQLite (Room)',
    language: 'kotlin',
    content: `package id.raportku.kelas5.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        SiswaEntity::class,
        MataPelajaranEntity::class,
        NilaiEntity::class,
        DeepLearningEntity::class,
        AiAnalisisEntity::class
    ],
    version = 1,
    exportSchema = true
)
abstract class RaportDatabase : RoomDatabase() {
    abstract fun raportDao(): RaportDao

    companion object {
        @Volatile
        private var INSTANCE: RaportDatabase? = null

        fun getInstance(context: Context): RaportDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    RaportDatabase::class.java,
                    "raportku_kelas5.sqlite"
                ).fallbackToDestructiveMigration().build()
                INSTANCE = instance
                instance
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/id/raportku/kelas5/data/remote/GeminiAiService.kt',
    label: 'GeminiAiService.kt',
    category: 'AI & Ekspor',
    language: 'kotlin',
    content: `package id.raportku.kelas5.data.remote

import id.raportku.kelas5.BuildConfig
import id.raportku.kelas5.data.local.AiAnalisisEntity
import id.raportku.kelas5.data.local.DeepLearningEntity
import id.raportku.kelas5.data.local.MataPelajaranEntity
import id.raportku.kelas5.data.local.NilaiEntity
import id.raportku.kelas5.data.local.SiswaEntity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

class GeminiAiService(
    private val client: OkHttpClient = OkHttpClient()
) {
    suspend fun analyzeStudentProgress(
        siswa: SiswaEntity,
        mapelList: List<MataPelajaranEntity>,
        nilaiList: List<NilaiEntity>,
        deepLearning: DeepLearningEntity?
    ): Result<AiAnalisisEntity> = withContext(Dispatchers.IO) {
        runCatching {
            val mapelById = mapelList.associateBy { it.id }
            val nilaiSummary = nilaiList.joinToString("\\n") { n ->
                val mapel = mapelById[n.mapelId]
                "- \${mapel?.nama ?: "Mapel"}: Nilai Akhir \${n.nilaiAkhir} (KKTP \${mapel?.kktp ?: 75})"
            }

            val prompt = """
                Analisis perkembangan belajar siswa SD Kelas 5 Kurikulum Merdeka Deep Learning.
                Nama: \${siswa.namaLengkap} (NISN: \${siswa.nisn})
                Ketidakhadiran: Sakit \${siswa.sakit}, Izin \${siswa.izin}, Alpha \${siswa.alpha}
                Nilai:
                $nilaiSummary
                Observasi Deep Learning (1-4): Berkesadaran=\${deepLearning?.berkesadaran ?: 3},
                Bermakna=\${deepLearning?.bermakna ?: 3}, Menggembirakan=\${deepLearning?.menggembirakan ?: 3},
                Penalaran Kritis=\${deepLearning?.penalaranKritis ?: 3}, Kreativitas=\${deepLearning?.kreativitas ?: 3}.
                Balas HANYA dalam JSON valid dengan field:
                ringkasan, kekuatanUtama (array), areaPenguatan (array), strategiMindful,
                strategiMeaningful, strategiJoyful, catatanWaliKelas, rekomendasiOrangTua.
            """.trimIndent()

            val payload = JSONObject().apply {
                put("contents", JSONArray().put(
                    JSONObject().put("parts", JSONArray().put(JSONObject().put("text", prompt)))
                ))
                put("generationConfig", JSONObject().put("responseMimeType", "application/json"))
            }

            val url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=\${BuildConfig.GEMINI_API_KEY}"
            val req = Request.Builder()
                .url(url)
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()

            client.newCall(req).execute().use { res ->
                if (!res.isSuccessful) error("HTTP \${res.code}: Gagal menghubungi layanan AI.")
                val body = JSONObject(res.body?.string().orEmpty())
                val text = body.getJSONArray("candidates")
                    .getJSONObject(0)
                    .getJSONObject("content")
                    .getJSONArray("parts")
                    .getJSONObject(0)
                    .getString("text")

                val parsed = JSONObject(text)
                AiAnalisisEntity(
                    siswaId = siswa.id,
                    ringkasan = parsed.optString("ringkasan"),
                    kekuatanUtamaJson = parsed.optJSONArray("kekuatanUtama")?.toString() ?: "[]",
                    areaPenguatanJson = parsed.optJSONArray("areaPenguatan")?.toString() ?: "[]",
                    strategiMindful = parsed.optString("strategiMindful"),
                    strategiMeaningful = parsed.optString("strategiMeaningful"),
                    strategiJoyful = parsed.optString("strategiJoyful"),
                    catatanWaliKelas = parsed.optString("catatanWaliKelas"),
                    rekomendasiOrangTua = parsed.optString("rekomendasiOrangTua")
                )
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/id/raportku/kelas5/export/RaportExportManager.kt',
    label: 'RaportExportManager.kt',
    category: 'AI & Ekspor',
    language: 'kotlin',
    content: `package id.raportku.kelas5.export

import android.content.Context
import android.graphics.Color
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import id.raportku.kelas5.data.local.MataPelajaranEntity
import id.raportku.kelas5.data.local.NilaiEntity
import id.raportku.kelas5.data.local.SiswaEntity
import org.apache.poi.xssf.usermodel.XSSFWorkbook
import java.io.File
import java.io.FileOutputStream

class RaportExportManager(private val context: Context) {

    /**
     * Ekspor Raport Siswa ke PDF (100% Offline menggunakan Android PdfDocument)
     */
    fun exportRaportPdf(
        siswa: SiswaEntity,
        mapelList: List<MataPelajaranEntity>,
        nilaiList: List<NilaiEntity>
    ): File {
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create() // A4 72dpi
        val page = doc.startPage(pageInfo)
        val canvas = page.canvas

        val titlePaint = Paint().apply {
            color = Color.parseColor("#0F172A")
            textSize = 15f
            isFakeBoldText = true
        }
        val subtitlePaint = Paint().apply {
            color = Color.parseColor("#0F766E")
            textSize = 10.5f
            isFakeBoldText = true
        }
        val bodyPaint = Paint().apply {
            color = Color.parseColor("#1E293B")
            textSize = 10f
        }

        var y = 46f
        canvas.drawText("LAPORAN HASIL BELAJAR (RAPORT) SD KELAS 5", 42f, y, titlePaint)
        y += 18f
        canvas.drawText("Kurikulum Merdeka — Pendekatan Deep Learning", 42f, y, subtitlePaint)
        y += 28f

        canvas.drawText("Nama Siswa : \${siswa.namaLengkap}", 42f, y, bodyPaint)
        canvas.drawText("NIS / NISN : \${siswa.nis} / \${siswa.nisn}", 330f, y, bodyPaint)
        y += 22f

        val nilaiByMapel = nilaiList.associateBy { it.mapelId }
        mapelList.forEachIndexed { index, mapel ->
            val rec = nilaiByMapel[mapel.id]
            val skor = rec?.nilaiAkhir?.toString() ?: "-"
            canvas.drawText("\${index + 1}. \${mapel.nama}", 42f, y, bodyPaint)
            canvas.drawText("Nilai: $skor (KKTP \${mapel.kktp})", 400f, y, bodyPaint)
            y += 18f
        }

        doc.finishPage(page)
        val outFile = File(context.getExternalFilesDir(null), "Raport_\${siswa.nis}.pdf")
        FileOutputStream(outFile).use { doc.writeTo(it) }
        doc.close()
        return outFile
    }

    /**
     * Ekspor Leger Nilai Kelas 5 ke Excel (.xlsx) 100% Offline menggunakan Apache POI
     */
    fun exportLegerExcel(
        siswaList: List<SiswaEntity>,
        mapelList: List<MataPelajaranEntity>,
        allNilai: List<NilaiEntity>
    ): File {
        val workbook = XSSFWorkbook()
        val sheet = workbook.createSheet("Leger Nilai Kelas 5")

        val headerRow = sheet.createRow(0)
        headerRow.createCell(0).setCellValue("No")
        headerRow.createCell(1).setCellValue("NIS")
        headerRow.createCell(2).setCellValue("Nama Siswa")
        mapelList.forEachIndexed { idx, mapel ->
            headerRow.createCell(3 + idx).setCellValue(mapel.kode)
        }
        headerRow.createCell(3 + mapelList.size).setCellValue("Rata-Rata")

        siswaList.forEachIndexed { sIdx, siswa ->
            val row = sheet.createRow(sIdx + 1)
            row.createCell(0).setCellValue((sIdx + 1).toDouble())
            row.createCell(1).setCellValue(siswa.nis)
            row.createCell(2).setCellValue(siswa.namaLengkap)

            var total = 0.0
            var count = 0
            mapelList.forEachIndexed { mIdx, mapel ->
                val nilai = allNilai.find { it.siswaId == siswa.id && it.mapelId == mapel.id }
                if (nilai != null) {
                    row.createCell(3 + mIdx).setCellValue(nilai.nilaiAkhir.toDouble())
                    total += nilai.nilaiAkhir
                    count++
                } else {
                    row.createCell(3 + mIdx).setCellValue("-")
                }
            }
            val avg = if (count > 0) total / count else 0.0
            row.createCell(3 + mapelList.size).setCellValue(avg)
        }

        val outFile = File(context.getExternalFilesDir(null), "Leger_Raport_Kelas5.xlsx")
        FileOutputStream(outFile).use { workbook.write(it) }
        workbook.close()
        return outFile
    }
}
`,
  },
  {
    path: 'app/src/main/java/id/raportku/kelas5/ui/RaportViewModel.kt',
    label: 'RaportViewModel.kt',
    category: 'UI Jetpack Compose',
    language: 'kotlin',
    content: `package id.raportku.kelas5.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import id.raportku.kelas5.data.local.*
import id.raportku.kelas5.data.remote.GeminiAiService
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

class RaportViewModel(
    private val dao: RaportDao,
    private val aiService: GeminiAiService
) : ViewModel() {

    val siswaList: StateFlow<List<SiswaEntity>> =
        dao.observeAllSiswa().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val mapelList: StateFlow<List<MataPelajaranEntity>> =
        dao.observeAllMapel().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val allNilai: StateFlow<List<NilaiEntity>> =
        dao.observeAllNilai().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private val _aiLoading = MutableStateFlow(false)
    val aiLoading: StateFlow<Boolean> = _aiLoading.asStateFlow()

    fun saveSiswa(siswa: SiswaEntity) = viewModelScope.launch {
        dao.upsertSiswa(siswa)
    }

    fun deleteSiswa(siswa: SiswaEntity) = viewModelScope.launch {
        dao.deleteSiswa(siswa)
    }

    fun saveMapel(mapel: MataPelajaranEntity) = viewModelScope.launch {
        dao.upsertMapel(mapel)
    }

    fun deleteMapel(mapel: MataPelajaranEntity) = viewModelScope.launch {
        dao.deleteMapel(mapel)
    }

    fun saveNilai(
        siswaId: Long,
        mapelId: Long,
        sumatifAkhir: Int,
        deskripsi: String
    ) = viewModelScope.launch {
        val nilaiAkhir = sumatifAkhir.coerceIn(0, 100)
        dao.upsertNilai(
            NilaiEntity(
                siswaId = siswaId,
                mapelId = mapelId,
                formatif1 = nilaiAkhir,
                formatif2 = nilaiAkhir,
                formatif3 = nilaiAkhir,
                sumatifLingkup = nilaiAkhir,
                sumatifAkhir = nilaiAkhir,
                nilaiAkhir = nilaiAkhir,
                deskripsiCapaian = deskripsi
            )
        )
    }

    fun runAiAnalysis(siswa: SiswaEntity, deepLearning: DeepLearningEntity?) = viewModelScope.launch {
        _aiLoading.value = true
        val nilaiSiswa = allNilai.value.filter { it.siswaId == siswa.id }
        aiService.analyzeStudentProgress(siswa, mapelList.value, nilaiSiswa, deepLearning)
            .onSuccess { hasil -> dao.upsertAiAnalisis(hasil) }
        _aiLoading.value = false
    }
}
`,
  },
  {
    path: 'app/src/main/java/id/raportku/kelas5/ui/MainActivity.kt',
    label: 'MainActivity.kt',
    category: 'UI Jetpack Compose',
    language: 'kotlin',
    content: `package id.raportku.kelas5.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import id.raportku.kelas5.data.local.RaportDatabase
import id.raportku.kelas5.data.local.SiswaEntity
import id.raportku.kelas5.data.remote.GeminiAiService

private val TealPrimary = Color(0xFF0F766E)
private val SlateCanvas = Color(0xFFF8FAFC)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val db = RaportDatabase.getInstance(this)
        val viewModel = RaportViewModel(db.raportDao(), GeminiAiService())

        setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = TealPrimary,
                    background = SlateCanvas,
                    surface = Color.White
                )
            ) {
                RaportKuApp(viewModel)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RaportKuApp(viewModel: RaportViewModel) {
    var selectedTab by remember { mutableIntStateOf(0) }
    val siswaList by viewModel.siswaList.collectAsState()
    val mapelList by viewModel.mapelList.collectAsState()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("RaportKu 5 · Kurikulum Merdeka") },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color.White,
                    titleContentColor = Color(0xFF0F172A)
                )
            )
        },
        bottomBar = {
            NavigationBar(containerColor = Color.White) {
                NavigationBarItem(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    icon = { Icon(Icons.Default.Dashboard, contentDescription = "Beranda") },
                    label = { Text("Beranda") }
                )
                NavigationBarItem(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    icon = { Icon(Icons.Default.People, contentDescription = "Siswa") },
                    label = { Text("Siswa") }
                )
                NavigationBarItem(
                    selected = selectedTab == 2,
                    onClick = { selectedTab = 2 },
                    icon = { Icon(Icons.Default.MenuBook, contentDescription = "Mapel") },
                    label = { Text("Mapel") }
                )
                NavigationBarItem(
                    selected = selectedTab == 3,
                    onClick = { selectedTab = 3 },
                    icon = { Icon(Icons.Default.EditNote, contentDescription = "Nilai") },
                    label = { Text("Nilai & AI") }
                )
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(16.dp)
        ) {
            when (selectedTab) {
                0 -> Text(
                    "Ringkasan Kelas V: \${siswaList.size} Siswa · \${mapelList.size} Mata Pelajaran (SQLite Offline Ready)",
                    style = MaterialTheme.typography.titleMedium
                )
                1 -> SiswaListScreen(
                    siswaList = siswaList,
                    onDelete = { viewModel.deleteSiswa(it) }
                )
                2 -> Text("Kelola \${mapelList.size} Mata Pelajaran Fase C Kelas 5")
                3 -> Text("Input Nilai Formatif, Sumatif, Deep Learning & Analisis AI")
            }
        }
    }
}

@Composable
fun SiswaListScreen(
    siswaList: List<SiswaEntity>,
    onDelete: (SiswaEntity) -> Unit
) {
    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        items(siswaList, key = { it.id }) { siswa ->
            OutlinedCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text(siswa.namaLengkap, style = MaterialTheme.typography.titleMedium)
                        Text(
                            "NIS \${siswa.nis} · NISN \${siswa.nisn}",
                            style = MaterialTheme.typography.bodySmall,
                            color = Color(0xFF64748B)
                        )
                    }
                    IconButton(onClick = { onDelete(siswa) }) {
                        Icon(Icons.Default.DeleteOutline, contentDescription = "Hapus Siswa")
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/id/raportku/kelas5/ui/theme/ThemeManager.kt',
    label: 'ThemeManager.kt',
    category: 'UI Jetpack Compose',
    language: 'kotlin',
    content: `package id.raportku.kelas5.ui.theme

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "tema_tampilan")
data class TemaTampilanEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val nama: String,
    val kategori: String,
    val aksenHex: Long,
    val bgTipe: String, // "solid", "preset", atau "upload"
    val bgUriOrAsset: String,
    val bgOpasitas: Float = 0.30f,
    val isAktif: Boolean = false
)

val PresetTemaPendidikan = listOf(
    TemaTampilanEntity(1, "Klasik Merdeka (Polos)", "Kurikulum Merdeka", 0xFF0F766E, "solid", "#F8FAFC", 1f, true),
    TemaTampilanEntity(2, "Ruang Kelas Merdeka", "Lingkungan Belajar", 0xFF047857, "preset", "bg_kelas_merdeka", 0.28f),
    TemaTampilanEntity(3, "Eksplorasi IPAS & Sains", "Sains & Numerasi", 0xFF0369A1, "preset", "bg_ipas_sains", 0.38f),
    TemaTampilanEntity(4, "Sudut Literasi & Bahasa", "Literasi Sekolah", 0xFF4338CA, "preset", "bg_literasi", 0.36f),
    TemaTampilanEntity(5, "Budaya Batik Nusantara", "Kearifan Lokal", 0xFFB45309, "preset", "bg_nusantara", 0.45f)
)

@Composable
fun UploadBackgroundPickerButton(
    onImageSelected: (Uri) -> Unit
) {
    val launcher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) onImageSelected(uri)
    }

    Button(
        onClick = { launcher.launch("image/*") },
        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0F766E))
    ) {
        Text("Unggah Gambar Latar Belakang")
    }
}
`,
  },
];

export async function downloadKotlinProjectZip(): Promise<void> {
  const zip = new JSZip();
  KOTLIN_PROJECT_FILES.forEach((file) => {
    zip.file(`RaportKu5-Android-Kotlin/${file.path}`, file.content);
  });
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'RaportKu5-Android-Kotlin-Compose-SQLite.zip';
  a.click();
  URL.revokeObjectURL(url);
}
