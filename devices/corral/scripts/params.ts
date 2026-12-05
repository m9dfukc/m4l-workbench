// Prints Corral's Live parameters (js/src/device_model.ts PARAMS) as JSON, for the shell generator and its check.
// Usage: node devices/corral/scripts/params.ts
import { PARAMS } from "../js/src/device_model.ts";

process.stdout.write(JSON.stringify(PARAMS, null, 1) + "\n");
