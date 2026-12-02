import type { TextParser } from "~/features/count/domain/types";
import { parseTextRegex } from "~/features/count/domain/regex-parser";

export const regexTextParser: TextParser = (text) => Promise.resolve(parseTextRegex(text));
