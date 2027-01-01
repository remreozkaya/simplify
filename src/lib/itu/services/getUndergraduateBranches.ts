import { publicCache } from "./publicCache";
import { ITU_CACHE_REVALIDATE_SECONDS } from "../constants";
import { fetchBranchesPage } from "@/lib/itu/client/fetchBranchesPage";
import { ItuObsUpstreamError } from "@/lib/itu/errors";
import { parseUndergraduateBranches } from "@/lib/itu/parsers/parseUndergraduateBranches";
import type { ItuBranch } from "@/lib/itu/types";

const directory = publicCache<ItuBranch[]>(ITU_CACHE_REVALIDATE_SECONDS, branches => branches.length > 0);

export function getUndergraduateBranches() {
  return directory("branches", loadBranches);
}

async function loadBranches(): Promise<ItuBranch[]> {
  const response = await fetchBranchesPage();

  try {
    return parseUndergraduateBranches(response);
  } catch (error: unknown) {
    throw new ItuObsUpstreamError(
      "İTÜ OBS returned an invalid branch list.",
      { cause: error },
    );
  }
}
