// Op → route map of the hub's API, for the SDK's API client (`createLiveClient(cfg, { routes })`).
// `operations.json` is written by `manage.py export_operation_routes` from the API's OpenAPI; never edit it by hand.
import { parseOperationRoutes } from '@erplora/ui/sdk';

import operations from './operations.json';

export const OPERATION_ROUTES = parseOperationRoutes(operations);
