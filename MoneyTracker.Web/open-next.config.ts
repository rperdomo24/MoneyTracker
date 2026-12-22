import { defineCloudflareConfig } from '@opennextjs/cloudflare'

// No incremental cache: the pages are client-rendered against the API, nothing is revalidated on the server.
export default defineCloudflareConfig()
