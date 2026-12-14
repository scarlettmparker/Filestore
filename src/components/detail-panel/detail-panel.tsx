import { usePageData } from "@sun/ssr/react";
import { KeyDetail, LocateKeyDetailQuery, TorrentDownload } from "~/generated/graphql";
import KeyDetailPanel from "~/components/key-detail";
import KeyDetailPlaceholder from "~/components/key-detail-placeholder";
import TorrentDetailPanel from "~/components/torrent-detail";
import ReviewPanel from "~/components/review-panel";
import type { Translator } from "@sun/i18n";

type DetailPanelProps = {
  /**
   * Bucket holding the selected key.
   */
  bucket: string;
  /**
   * Currently selected key path, or null.
   */
  selectedKey: string | null;
  /**
   * i18n translation function.
   */
  t: Translator;
  /**
   * Torrent download data for the selected key, if it is a torrent.
   */
  torrentInfo?: TorrentDownload | null;
  /**
   * Whether the selected key is a directory.
   */
  isDirectory: boolean;
};

/**
 * Renders the detail panel for a selected key.
 * Must be wrapped in Suspense by the parent so that the thrown promise
 * from getPageData is caught at the correct boundary level.
 */
const DetailPanel = (props: DetailPanelProps) => {
  const { bucket, selectedKey, t, torrentInfo, isDirectory } = props;

  if (selectedKey && torrentInfo) {
    return <TorrentDetailPanel torrent={torrentInfo} t={t} />;
  }

  const { data: detail } = usePageData<LocateKeyDetailQuery["filestoreQueries"]["locate"]>(
    "detail",
    "keyDetail",
    { bucket, keyPath: selectedKey },
  );

  const hasDetail = detail && (detail as Record<string, unknown>).__typename !== "Placeholder";

  if (!selectedKey) {
    return <KeyDetailPlaceholder t={t} />;
  }

  return (
    <>
      {hasDetail ? (
        <KeyDetailPanel detail={detail as KeyDetail} t={t} />
      ) : (
        <KeyDetailPlaceholder t={t} />
      )}
      {!isDirectory ? <ReviewPanel bucket={bucket} keyPath={selectedKey} t={t} /> : null}
    </>
  );
};

export default DetailPanel;
