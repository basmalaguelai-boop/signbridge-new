import { createFileRoute } from "@tanstack/react-router";
import VideoTranslateTest from "@/components/translate/VideoTranslateTest";

export const Route = createFileRoute("/_site/translate-test")({
  head: () => ({
    meta: [
      { title: "Translate a recording — SignBridge" },
      {
        name: "description",
        content:
          "Upload a short ASL clip and read the English sentence the pretrained model produces, with its measured limits shown beside it.",
      },
    ],
  }),
  component: VideoTranslateTest,
});