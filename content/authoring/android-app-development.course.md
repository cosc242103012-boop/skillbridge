:::course
slug: android-app-development
title: Android App Development
category: Mobile
summary: Build native Android apps with Kotlin and Jetpack Compose.
difficulty: intermediate
hours: 20
cover: https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: Android and Kotlin basics, building screens with Jetpack Compose, navigation and state, then data, networking and publishing.
:::overview
Android runs on billions of devices. This path teaches modern Android development with Kotlin, the recommended language, and Jetpack Compose, the modern toolkit for building user interfaces. You will build screens, navigate between them, keep state correct, load data and prepare an app for release.
:::objectives
- Set up Android Studio and run an app on an emulator or device
- Write Kotlin using variables, functions, classes and null safety
- Build screens with Jetpack Compose
- Navigate between screens and manage state
- Store data locally and call web APIs
- Prepare an app for release
:::prereqs
- Basic programming experience in any language
- A computer that can run Android Studio

:::module Android and Kotlin Basics
summary: Set up your tools and learn the Kotlin you need.
:::lesson Android Studio and app structure | 12
Android Studio is the official tool for building Android apps. A project has a **manifest** (which declares the app, its activities and permissions), source code, and **resources** such as strings and images. An **Activity** is the entry point that shows your screen. Run apps on the built-in emulator or on a real phone with USB debugging.
:::exercise
Install Android Studio, create an Empty Activity project, run it on an emulator and change the greeting text.
:::lesson Kotlin essentials | 14
Declare values with `val` (read-only) and `var` (changeable). Kotlin has **null safety**: a type like `String?` can be null and the compiler makes you handle it. Functions use `fun`, data holders use `data class`, and collections have helpful functions such as `map` and `filter`.
:::code kotlin | Kotlin basics
data class Course(val title: String, val hours: Int)

fun longCourses(courses: List<Course>): List<String> =
    courses.filter { it.hours >= 10 }.map { it.title }

fun main() {
    val courses = listOf(Course("Kotlin", 12), Course("Compose", 8))
    val name: String? = null
    println(longCourses(courses))
    println(name?.length ?: 0)
}
:::exercise
Write a data class for a student and a function that returns the names of students who passed (mark of 50 or more).
:::quiz
Q: What does the Android manifest declare?
* The app's components and permissions
- The app's images only
- The Kotlin version
> The manifest describes the app to the system.

Q: What does the ? in String? mean?
* The value can be null
- The value is required
- The value is private
> Kotlin makes nullability explicit.

Q: Which keyword declares a read-only variable?
- var
* val
- let
> val cannot be reassigned.

:::module Building Screens with Jetpack Compose
summary: Describe interfaces with composable functions.
:::lesson Composables and layouts | 14
In Compose you describe the interface with **composable functions** marked `@Composable`. `Column` and `Row` arrange children, `Box` stacks them, and **modifiers** change size, padding and behaviour. Text, Button and Image are built-in. Build small composables and combine them.
:::code kotlin | A simple screen
@Composable
fun CourseCard(title: String, hours: Int) {
    Column(modifier = Modifier.padding(16.dp)) {
        Text(text = title, style = MaterialTheme.typography.titleMedium)
        Text(text = "$hours hours")
    }
}

@Composable
fun CourseList(courses: List<Pair<String, Int>>) {
    LazyColumn {
        items(courses) { (title, hours) -> CourseCard(title, hours) }
    }
}
:::exercise
Build a profile screen with an avatar placeholder, a name, a short bio and a Follow button.
:::lesson State in Compose | 14
UI is a function of **state**. When state changes, Compose redraws the parts that depend on it. Keep state with `remember { mutableStateOf(...) }` and use **state hoisting**: the composable receives the value and a callback, so the caller owns the state. For screen-level state, use a `ViewModel` so it survives rotation.
:::code kotlin | State hoisting
@Composable
fun LikeButton(liked: Boolean, onToggle: () -> Unit) {
    Button(onClick = onToggle) { Text(if (liked) "Liked" else "Like") }
}

@Composable
fun Screen() {
    var liked by remember { mutableStateOf(false) }
    LikeButton(liked = liked, onToggle = { liked = !liked })
}
:::exercise
Build a counter with plus and minus buttons that never goes below zero.
:::quiz
Q: Which annotation marks a function that describes UI in Compose?
* @Composable
- @UI
- @View
> Composable functions describe the interface.

Q: What is state hoisting?
* Moving state up so the caller owns it and passes it down
- Deleting state
- Saving state to disk
> It keeps composables reusable and testable.

Q: Which Compose component efficiently shows a long list?
- Column
* LazyColumn
- Box
> LazyColumn only composes visible items.

:::module Navigation and Architecture
summary: Move between screens and structure the app.
:::lesson Navigation | 12
Use the Navigation component for Compose. A `NavHost` holds the screens (**destinations**) and a `NavController` moves between them. Give each destination a route string, and pass small values such as ids as arguments rather than whole objects.

Keep navigation at the top of your app and pass lambdas such as `onOpenCourse` down to screens, so each screen stays easy to preview and test. The system Back button should return users to the previous screen without extra code.
:::code kotlin | A two-screen app
@Composable
fun AppNav() {
    val nav = rememberNavController()
    NavHost(navController = nav, startDestination = "home") {
        composable("home") {
            Button(onClick = { nav.navigate("detail/42") }) { Text("Open course") }
        }
        composable("detail/{id}") { entry ->
            Text("Course " + entry.arguments?.getString("id"))
        }
    }
}
:::exercise
Create a list screen and a detail screen that receives the clicked item's id.
:::lesson ViewModel and app architecture | 14
Split the app into layers: the **UI** shows state, a **ViewModel** holds screen state and logic, and a **repository** gets data from the network or database. The UI observes a `StateFlow` and reacts to changes. This keeps screens simple and logic testable.
:::code kotlin | A ViewModel
class CoursesViewModel(private val repo: CourseRepository) : ViewModel() {
    private val _state = MutableStateFlow<List<Course>>(emptyList())
    val state: StateFlow<List<Course>> = _state

    init {
        viewModelScope.launch { _state.value = repo.loadCourses() }
    }
}
:::exercise
Move the list data of your app into a ViewModel and expose it as a StateFlow.
:::quiz
Q: What does a NavHost contain?
* The app's navigation destinations
- The database
- The images
> It maps routes to screens.

Q: What is the ViewModel's role?
* Holds screen state and logic and survives rotation
- Draws pixels
- Stores images
> It separates logic from UI.

Q: What should you pass as a navigation argument?
* Small values such as an id
- Large objects
- Entire lists
> Load the rest from the repository.

:::module Data, Networking and Publishing
summary: Store data, call APIs and release your app.
:::lesson Local storage with Room | 14
**Room** is the recommended library for a local SQLite database. You define an `@Entity` (a table), a `@Dao` (the queries) and a `@Database`. Queries run off the main thread, and a `Flow` return type updates the UI when data changes.

Create one database instance for the whole app and never run queries on the main thread; Room blocks that by default. When you change the schema, raise the database version and provide a migration so users keep their data.
:::code kotlin | Room entity and DAO
@Entity
data class Note(@PrimaryKey(autoGenerate = true) val id: Int = 0, val text: String)

@Dao
interface NoteDao {
    @Query("SELECT * FROM Note ORDER BY id DESC")
    fun all(): Flow<List<Note>>

    @Insert
    suspend fun add(note: Note)
}
:::exercise
Build a notes screen that saves notes with Room and shows them in a list.
:::lesson Networking and releasing your app | 16
Use **Retrofit** with a JSON converter to call REST APIs from a coroutine, and always show loading and error states. Add the `INTERNET` permission in the manifest. To release, set a version, create a signing key, build an Android App Bundle, test on real devices and publish through the Google Play Console with a privacy policy.
:::code kotlin | A Retrofit interface
interface Api {
    @GET("courses")
    suspend fun courses(): List<CourseDto>
}

val api = Retrofit.Builder()
    .baseUrl("https://api.example.com/")
    .addConverterFactory(GsonConverterFactory.create())
    .build()
    .create(Api::class.java)
:::exercise
Fetch a list from a public API, show a progress indicator while loading and an error message with a retry button if it fails.
:::quiz
Q: What does a Room DAO contain?
* The database queries
- The UI
- The app icon
> A DAO defines how you access data.

Q: Which manifest permission does an app need to use the internet?
* INTERNET
- NETWORK_ONLY
- WEB
> Declare android.permission.INTERNET.

Q: Which file format is used to publish to Google Play?
* Android App Bundle
- ZIP
- EXE
> Play expects an app bundle.

:::project mini | Habit tracker
Build a Compose app where users add daily habits, tick them off and see a streak count. Save the data with Room.
- A list screen and an add screen
- State handled correctly across rotation
- Data persisted locally
:::project final | Course companion app
Build an app that loads a list of courses from an API, lets users open a detail screen, save favourites locally and view them offline.
- Navigation between list, detail and favourites
- ViewModel and repository structure
- Retrofit networking with loading and error states
- Room storage for favourites
- A signed release build
:::resource docs | Android Basics with Compose | https://developer.android.com/courses/android-basics-compose/course
:::resource docs | Kotlin documentation | https://kotlinlang.org/docs/home.html
:::resource docs | Jetpack Compose | https://developer.android.com/develop/ui/compose
:::exam
Q: Which language is recommended for new Android apps?
* Kotlin
- COBOL
- Perl
> Google recommends Kotlin.

Q: In Compose, what happens when state changes?
* The affected UI is recomposed
- The app restarts
- Nothing
> Compose redraws parts that read the state.

Q: Which library is recommended for local databases?
* Room
- Excel
- JSON files only
> Room wraps SQLite.

Q: What is an Activity?
* An entry point that shows a screen
- A database table
- A network request
> Activities host the app's UI.

