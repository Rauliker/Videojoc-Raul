import * as db from "./infrastructure/supabase/index.js";
import { createApp } from "./presentation/app-controller.js";

createApp(db);
