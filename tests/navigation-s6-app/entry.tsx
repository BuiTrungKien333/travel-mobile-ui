import { registerRootComponent } from "expo";
import { ExpoRoot } from "expo-router";
const context = require.context("./app");
function QAApp() { return <ExpoRoot context={context} />; }
registerRootComponent(QAApp);
