import { ScrollView, View } from "react-native";

import { AuthForm } from "#src/components/auth-form.tsx";

const Login = () => (
  <ScrollView
    className="bg-background flex-1"
    contentContainerClassName="px-4 pt-8 pb-10"
    keyboardShouldPersistTaps="handled"
  >
    <View className="border-border bg-card rounded-2xl border p-4">
      <AuthForm />
    </View>
  </ScrollView>
);

export default Login;
