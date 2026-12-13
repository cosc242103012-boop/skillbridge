:::course
slug: mobile-app-development
title: Mobile App Development
category: Mobile
summary: Create cross-platform apps for iOS and Android with React Native.
difficulty: intermediate
hours: 18
cover: https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=70
roadmap: Four stages: cross-platform fundamentals, building UI with components, navigation and device features, then data and releasing your app.
:::overview
With React Native and Expo you write one JavaScript or TypeScript codebase that runs on both iOS and Android. This path teaches the core components, layout, navigation, state, device features and how to release an app.
:::objectives
- Create and run an Expo project on a phone or emulator
- Build screens with core components and Flexbox layout
- Handle user input, lists and state
- Navigate between screens
- Use device features such as storage
- Fetch data from an API and prepare a release build
:::prereqs
- JavaScript and basic React (components, props, state)
- Node.js installed

:::module Cross-platform Fundamentals
summary: How React Native works and how to start a project.
:::lesson What React Native is and how to start | 12
React Native lets you build native mobile interfaces with React. Your components render real native views, not web pages. **Expo** is a toolkit that makes development easier: you can run your app on a real phone with the Expo Go app and see changes instantly. Start a project from the terminal.
:::code bash | Create and run an app
npx create-expo-app@latest my-app
cd my-app
npx expo start
:::exercise
Create an Expo project, run it on your phone or an emulator, and change the text on the first screen.
:::lesson Core components and styling | 14
Instead of div and span you use `View` and `Text`. Styles are JavaScript objects created with `StyleSheet`, and layout uses **Flexbox** with the main axis vertical by default. Common components are `Image`, `Pressable`, `TextInput`, `ScrollView` and `FlatList`.
:::code jsx | A simple screen
import { View, Text, Pressable, StyleSheet } from "react-native";

export default function Welcome() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome to SkillBridge</Text>
      <Pressable style={styles.button} onPress={() => alert("Hello!")}>
        <Text style={styles.buttonText}>Start</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  title: { fontSize: 24, fontWeight: "700", marginBottom: 16 },
  button: { backgroundColor: "#3478f6", paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12 },
  buttonText: { color: "#fff", fontWeight: "600" },
});
:::exercise
Build a profile card with an image, a name, a short bio and a button.
:::quiz
Q: What does Expo provide?
* Tools that make developing and running React Native apps easier
- A database
- A new language
> Expo simplifies setup, testing and building.

Q: Which component replaces div for layout?
- Box
* View
- Section
> View is the basic container.

Q: What is the default main axis for Flexbox in React Native?
* Vertical (column)
- Horizontal (row)
- Diagonal
> Flex direction defaults to column.

:::module Building the Interface
summary: Lists, input and state.
:::lesson Lists and forms | 14
Use `FlatList` for long lists because it renders only the items on screen. Give each item a stable `keyExtractor`. For forms use `TextInput` with state, set the correct `keyboardType`, and show validation messages near the field.

Handle the keyboard's submit key so users can finish a form without leaving the keyboard. Wrap forms in `KeyboardAvoidingView` so the keyboard does not hide fields, and show validation messages when a field loses focus.
:::code jsx | A list of courses
import { FlatList, Text, View } from "react-native";

const courses = [
  { id: "1", title: "Web Development" },
  { id: "2", title: "Python" },
];

export default function CourseList() {
  return (
    <FlatList
      data={courses}
      keyExtractor={(c) => c.id}
      renderItem={({ item }) => (
        <View style={{ padding: 16 }}>
          <Text>{item.title}</Text>
        </View>
      )}
    />
  );
}
:::exercise
Build a screen with a TextInput and an Add button that adds typed items to a FlatList.
:::lesson State and reusable components | 14
Use `useState` for local state and lift it up when several components need it. Extract repeated UI into small components with clear props. For app-wide state such as the signed-in user, use React Context.

Keep state as close as possible to where it is used and lift it up only when two components need it. A component that only displays data and calls functions it receives is easier to reuse and test than one that owns everything.
:::exercise
Create a reusable Button component with a title and a variant prop (primary or secondary) and use it three times.
:::quiz
Q: Why use FlatList instead of mapping a ScrollView?
* It renders only visible items, which saves memory
- It is prettier
- ScrollView is deprecated
> FlatList virtualizes long lists.

Q: What does keyExtractor provide?
* A stable unique key for each item
- The item's color
- The screen title
> Keys help React track items.

Q: Which prop shows a numeric keyboard on TextInput?
* keyboardType="numeric"
- inputType="number"
- mode="digits"
> keyboardType controls the keyboard.

:::module Navigation and Device Features
summary: Move between screens and use the device.
:::lesson Navigation | 12
Expo Router or React Navigation lets users move between screens. A **stack** pushes screens on top of each other, and **tabs** switch between main sections. Pass small parameters such as an id and load the full data on the destination screen.

Keep the bottom tab bar for the three to five main sections only. Deep links such as `myapp://course/42` open the right screen directly, and Expo Router supports them because every screen is a file with its own path.
:::code jsx | Navigating with Expo Router
import { Link, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

export function Home() {
  return <Link href="/course/42">Open course 42</Link>;
}

export function CourseScreen() {
  const { id } = useLocalSearchParams();
  return <View><Text>Course {id}</Text></View>;
}
:::exercise
Create a tab layout with Home and Profile, and a detail screen opened from Home.
:::lesson Storage and device features | 14
Save small data on the device with AsyncStorage, and secrets such as tokens with SecureStore. Many features need **permissions**, such as camera and location: ask only when needed and explain why. Always handle the case where the user says no.

Storage can fail or be empty, so always provide a default value and wrap reads in `try / catch`. Do not keep large files or secrets in AsyncStorage because it is not encrypted.
:::code javascript | Saving a value
import AsyncStorage from "@react-native-async-storage/async-storage";

export async function saveTheme(theme) {
  await AsyncStorage.setItem("theme", theme);
}

export async function loadTheme() {
  return (await AsyncStorage.getItem("theme")) ?? "light";
}
:::exercise
Save the user's name on the device and show it again after the app restarts.
:::quiz
Q: Where should an authentication token be stored?
* In secure storage
- In plain text in the app code
- In the app name
> SecureStore uses the platform's secure storage.

Q: What should you do if a user denies a permission?
* Handle it gracefully and explain what feature is unavailable
- Crash
- Ask repeatedly
> Respect the user's choice.

Q: What does a stack navigator do?
* Pushes and pops screens
- Stores data
- Draws charts
> Stacks model forward and back navigation.

:::module Data and Releasing Your App
summary: Call APIs and ship to the stores.
:::lesson Fetching data from an API | 14
Use `fetch` inside `useEffect`, keep results in state, and always show loading and error states. Mobile networks fail often, so provide a retry button and avoid blocking the whole screen. Read the base URL from configuration, not hard-coded in every call.
:::code jsx | Loading data
import { useEffect, useState } from "react";
import { ActivityIndicator, Text } from "react-native";

export default function Courses() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("https://api.example.com/courses")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Request failed"))))
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <Text>{error}</Text>;
  if (!data) return <ActivityIndicator />;
  return <Text>{data.length} courses</Text>;
}
:::exercise
Show a list from a public API with a spinner while loading and a Retry button if it fails.
:::lesson Testing and publishing | 14
Test on both iOS and Android and on small and large screens. Use **EAS Build** to create store-ready builds. You need developer accounts for the Apple App Store and Google Play, app icons, screenshots, a privacy policy and a clear description. Release to a small test group first.
:::exercise
Write a pre-release checklist for your app covering devices, permissions, offline behaviour and store assets.
:::quiz
Q: Why show a retry option for network errors?
* Mobile connections are unreliable
- To confuse users
- It is required by React
> Users can recover without restarting the app.

Q: What does EAS Build do?
* Creates store-ready app builds in the cloud
- Writes your code
- Designs icons
> It produces iOS and Android binaries.

Q: What should you do before a public release?
* Test with a small group of real users first
- Release immediately
- Skip testing
> Early feedback catches problems.

:::project mini | Task manager app
Build an app to add, complete and delete tasks, saved on the device so they remain after restart.
- FlatList of tasks
- Add and complete actions
- Saved with AsyncStorage
:::project final | Course explorer app
Build a two-tab app that loads courses from an API, shows a detail screen, saves favourites on the device and handles loading, error and offline states.
- Tab and stack navigation
- API data with loading and error states
- Favourites stored locally
- Tested on iOS and Android
- A README with screenshots
:::resource docs | React Native docs | https://reactnative.dev/docs/getting-started
:::resource docs | Expo documentation | https://docs.expo.dev/
:::resource docs | Expo Router | https://docs.expo.dev/router/introduction/
:::exam
Q: What does React Native render?
* Real native views
- Only web pages
- Images only
> Components map to native UI elements.

Q: Which component is best for long lists?
* FlatList
- View
- Text
> FlatList renders only what is visible.

Q: Where should small non-sensitive settings be stored?
* AsyncStorage
- The source code
- The icon
> AsyncStorage keeps simple key-value data.

Q: Which tool builds store-ready apps in the cloud?
* EAS Build
- Photoshop
- npm audit
> EAS Build creates release binaries.

