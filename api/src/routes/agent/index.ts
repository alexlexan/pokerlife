// api/src/routes/agent/index.ts
import { Router } from "express";
import { requireAgentSecret } from "../../middleware/agentSecret";
import posts from "./posts";
import players from "./players";
import festivals from "./festivals";
import media from "./media";
import state from "./state";
import channels from "./channels";
import mediaSources from "./mediaSources";
import streams from "./streams";
import names from "./names";
import markets from "./markets";
import shop from "./shop";
import feedback from "./feedback";
import learnVideos from "./learnVideos";

const router = Router();
router.use(requireAgentSecret);
router.use(posts);
router.use(players);
router.use(festivals);
router.use(media);
router.use(state);
router.use(channels);
router.use(mediaSources);
router.use(streams);
router.use(names);
router.use(markets);
router.use(shop);
router.use(feedback);
router.use(learnVideos);

export default router;
