import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@sun/components";
import { useTranslation } from "@sun/i18n";
import { executeMutation } from "@sun/ssr";
import { TranscodeStatus, type TranscodeJob } from "~/generated/graphql";
import VideoViewer from "~/components/video-viewer";
import styles from "./viewer.module.css";

type VideoSource = {
  /**
   * Presigned URL for the playable object, or null when nothing is playable.
   */
  url: string | null;
  /**
   * Key of the playable object, or the requested key when unresolved.
   */
  key: string;
  /**
   * Whether the returned URL points at a browser-playable object.
   */
  playable: boolean;
  /**
   * Whether the original still needs transcoding before it can play.
   */
  needsTranscode: boolean;
  /**
   * Whether any source object exists for the key.
   */
  found: boolean;
};

const POLL_INTERVAL_MS = 2000;
const PREPARE_TIMEOUT_MS = 30 * 60 * 1000;

/**
 * Route component for the video viewer page. Reads bucket and key from
 * query params, resolves a playable source, and renders the video player.
 */
const ViewerRoute = () => {
  const { t } = useTranslation("bucket");
  const [params] = useSearchParams();
  const bucket = params.get("bucket");
  const key = params.get("key");
  const [source, setSource] = useState<VideoSource | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [job, setJob] = useState<TranscodeJob | null>(null);
  const cancelledRef = useRef(false);

  const resolveSource = useCallback(async () => {
    if (!bucket || !key) return null;
    return executeMutation<VideoSource>("filestore/resolve-video-source", { bucket, key });
  }, [bucket, key]);

  useEffect(() => {
    cancelledRef.current = false;
    resolveSource()
      .then(async (next) => {
        if (cancelledRef.current) return;
        setSource(next);
        if (!next?.needsTranscode || !bucket || !key) return;
        try {
          const current = await executeMutation<TranscodeJob | null>("filestore/transcode-status", {
            bucket,
            key,
          });
          if (cancelledRef.current || !current) return;
          setJob(current);
          if (
            current.status === TranscodeStatus.Queued ||
            current.status === TranscodeStatus.Running
          ) {
            setPreparing(true);
          } else if (current.status === TranscodeStatus.Failed) {
            setFailed(true);
          }
        } catch {
          return;
        }
      })
      .catch(() => {
        if (!cancelledRef.current) setFailed(true);
      });
    return () => {
      cancelledRef.current = true;
    };
  }, [bucket, key, resolveSource]);

  useEffect(() => {
    if (!preparing || !bucket || !key) return;
    let cancelled = false;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      try {
        const next = await executeMutation<TranscodeJob | null>("filestore/transcode-status", {
          bucket,
          key,
        });
        if (cancelled) return;
        if (!next) {
          const resolved = await resolveSource();
          if (cancelled) return;
          if (resolved?.playable) {
            setSource(resolved);
            setPreparing(false);
            setJob(null);
          } else {
            setPreparing(false);
            setFailed(true);
          }
          return;
        }
        setJob(next);
        if (next.status === TranscodeStatus.Done) {
          const resolved = await resolveSource();
          if (cancelled) return;
          if (resolved?.playable) {
            setSource(resolved);
            setPreparing(false);
            setJob(null);
          } else {
            setPreparing(false);
            setFailed(true);
          }
          return;
        }
        if (next.status === TranscodeStatus.Failed) {
          setPreparing(false);
          setFailed(true);
          return;
        }
        if (Date.now() - startedAt > PREPARE_TIMEOUT_MS) {
          setPreparing(false);
          setFailed(true);
          return;
        }
        timer = setTimeout(poll, POLL_INTERVAL_MS);
      } catch {
        if (cancelled) return;
        setPreparing(false);
        setFailed(true);
      }
    };

    timer = setTimeout(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [preparing, bucket, key, resolveSource]);

  const handlePrepare = useCallback(async () => {
    if (!bucket || !key) return;
    setFailed(false);
    setPreparing(true);
    setJob(null);
    try {
      const started = await executeMutation<TranscodeJob>("filestore/transcode-video", {
        bucket,
        key,
      });
      setJob(started);
      if (started.status === TranscodeStatus.Done) {
        const resolved = await resolveSource();
        if (resolved?.playable) {
          setSource(resolved);
          setPreparing(false);
        } else {
          setPreparing(false);
          setFailed(true);
        }
        return;
      }
      if (started.status === TranscodeStatus.Failed) {
        setPreparing(false);
        setFailed(true);
      }
    } catch {
      setPreparing(false);
      setFailed(true);
    }
  }, [bucket, key, resolveSource]);

  if (!bucket || !key) {
    return <p className={styles.message}>{t("viewer.missing-params")}</p>;
  }

  if (!source) {
    return null;
  }

  if (source.playable && source.url) {
    return (
      <VideoViewer src={source.url} bucket={bucket ?? undefined} sourceKey={key ?? undefined} />
    );
  }

  if (failed) {
    return (
      <div className={styles.prepare}>
        <p>{t("viewer.prepare-title")}</p>
        <p className={styles.message}>{t("viewer.prepare-failed")}</p>
        {job?.error && (
          <p className={styles.message}>{t("viewer.prepare-error", { message: job.error })}</p>
        )}
        <Button onClick={handlePrepare} disabled={preparing}>
          {t("viewer.prepare-action")}
        </Button>
      </div>
    );
  }

  if (source.needsTranscode) {
    const progress = Math.min(Math.max(job?.progress ?? 0, 0), 1);
    return (
      <div className={styles.prepare}>
        <p>{t("viewer.prepare-title")}</p>
        <p className={styles.message}>
          {preparing ? t("viewer.preparing") : t("viewer.prepare-body")}
        </p>
        {preparing && (
          <div className={styles.progress}>
            <span className={styles.progress_track}>
              <span
                className={styles.progress_fill}
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </span>
            <span className={styles.progress_value}>{Math.round(progress * 100)}%</span>
          </div>
        )}
        <Button onClick={handlePrepare} disabled={preparing}>
          {preparing ? t("viewer.preparing") : t("viewer.prepare-action")}
        </Button>
      </div>
    );
  }

  return <p className={styles.message}>{t("viewer.not-found")}</p>;
};

export default ViewerRoute;
