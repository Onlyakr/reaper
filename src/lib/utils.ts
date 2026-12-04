import { createCn } from "cn/config";

/**
 * Class merging that knows our type sizes (src/index.css). Without them, `text-caption` and
 * `text-fg-muted` look like two text colours and the size is dropped.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [{ text: ["caption", "body", "title", "heading", "welcome"] }],
    },
  },
});
