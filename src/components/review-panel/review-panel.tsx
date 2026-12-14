import { Suspense } from "react";
import type { Translator } from "@sun/i18n";
import ReviewPanelContent from "~/components/review-panel-content";
import { keyRemoteObject } from "~/utils/review";
import { ReviewPanelSkeleton } from "./skeletons";

type ReviewPanelProps = {
  /**
   * Bucket holding the selected key.
   */
  bucket: string;
  /**
   * Selected key path.
   */
  keyPath: string;
  /**
   * i18n translation function.
   */
  t: Translator;
};

/**
 * Loads and renders reviews for a selected Filestore key.
 */
const ReviewPanel = (props: ReviewPanelProps) => {
  const { bucket, keyPath, t } = props;
  const remoteObject = keyRemoteObject(bucket, keyPath);

  return (
    <Suspense fallback={<ReviewPanelSkeleton />}>
      <ReviewPanelContent bucket={bucket} keyPath={keyPath} remoteObject={remoteObject} t={t} />
    </Suspense>
  );
};

export default ReviewPanel;
