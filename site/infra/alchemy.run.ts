import * as Alchemy from 'alchemy';
import { Stage } from 'alchemy/Stage';
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Effect from 'effect/Effect';

const DOMAIN = 'monacula.mark-life.com';

export default Alchemy.Stack(
  'monacula-site',
  { providers: Cloudflare.providers(), state: Cloudflare.state() },
  Effect.gen(function* () {
    const live = (yield* Stage) === 'prod';
    const site = yield* Cloudflare.Worker('Site', {
      assets: { directory: '../../.deps/site', notFoundHandling: '404-page' },
      domain: live ? DOMAIN : undefined,
      workersDev: !live,
    });
    return { url: site.url };
  }),
);
