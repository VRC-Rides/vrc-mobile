import type { ComponentRef } from "react";
import type { ScrollView, TextInput, View } from "react-native";

// React Native 0.88 types the components as functions, so the instance types come from the ref.
export type ViewRef = ComponentRef<typeof View>;
export type ScrollViewRef = ComponentRef<typeof ScrollView>;
export type TextInputRef = ComponentRef<typeof TextInput>;
