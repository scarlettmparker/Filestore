import { useState, useTransition } from "react";
import { executeMutation, makeCacheKey, revalidatePageData } from "@sun/ssr";
import {
  Button,
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Form,
  FormField,
  FormItem,
  FormLabel,
  Input,
  TextArea,
} from "@sun/components";
import type { Translator } from "@sun/i18n";
import type { BlogDetail, GetPresignedUploadUrlResponse, ReviewContext } from "~/generated/graphql";
import ReviewCover from "~/components/review-cover";
import {
  keyRemoteObject,
  listValue,
  numberValue,
  parseList,
  reviewValues,
  stringValue,
} from "~/utils/review";
import styles from "./review-dialog.module.css";

type ReviewDialogProps = {
  /**
   * Bucket holding the reviewed key.
   */
  bucket: string;
  /**
   * Key path being reviewed.
   */
  keyPath: string;
  /**
   * Remote object key for the selected file.
   */
  remoteObject: string;
  /**
   * Review context containing the blog type and schema.
   */
  context: ReviewContext;
  /**
   * Existing review to edit, or null to create one.
   */
  review: BlogDetail | null;
  /**
   * i18n translation function.
   */
  t: Translator;
  /**
   * Called when the dialog closes.
   */
  onClose: () => void;
};

/**
 * Creates or edits a review blog post for a Filestore key.
 */
const ReviewDialog = (props: ReviewDialogProps) => {
  const { bucket, keyPath, remoteObject, context, review, t, onClose } = props;
  const values = reviewValues(review);
  const [title, setTitle] = useState(review?.post.title ?? "");
  const [content, setContent] = useState(review?.post.content ?? "");
  const [rating, setRating] = useState(String(numberValue(values, "rating") ?? 0));
  const [ratingMax, setRatingMax] = useState(String(numberValue(values, "ratingMax") ?? ""));
  const [listenCount, setListenCount] = useState(String(numberValue(values, "listenCount") ?? ""));
  const [mood, setMood] = useState(listValue(values, "mood"));
  const [tags, setTags] = useState(listValue(values, "tags"));
  const [linkedPostIds, setLinkedPostIds] = useState(listValue(values, "linkedPostIds"));
  const [year, setYear] = useState(String(numberValue(values, "year") ?? ""));
  const [format, setFormat] = useState(stringValue(values, "format"));
  const [coverKey, setCoverKey] = useState(stringValue(values, "coverImageKey"));
  const [remoteObjects, setRemoteObjects] = useState(
    (review?.post.remoteObject?.length ? review.post.remoteObject : [remoteObject]).join("\n"),
  );
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCoverChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const key = `reviews/${crypto.randomUUID()}-${file.name}`;
      const contentType = file.type || "application/octet-stream";
      const response = await executeMutation<GetPresignedUploadUrlResponse>(
        "filestore/get-presigned-upload-url",
        { bucket: "gallery", key, contentType },
      );
      const upload = await fetch(response.url, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: file,
      });
      if (!upload.ok) {
        throw new Error("Upload failed");
      }
      setCoverKey(key);
    } catch {
      setError(t("review.error-cover"));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending || uploading) return;
    setError(null);
    const propertySet: Record<string, unknown> = { rating: Number(rating) || 0 };
    const parsedRatingMax = Number(ratingMax);
    if (ratingMax.trim() && Number.isFinite(parsedRatingMax)) {
      propertySet.ratingMax = parsedRatingMax;
    }
    const parsedListenCount = Number(listenCount);
    if (listenCount.trim() && Number.isFinite(parsedListenCount)) {
      propertySet.listenCount = parsedListenCount;
    }
    const parsedYear = Number(year);
    if (year.trim() && Number.isFinite(parsedYear)) {
      propertySet.year = parsedYear;
    }
    if (format.trim()) propertySet.format = format.trim();
    const moodList = parseList(mood);
    if (moodList.length) propertySet.mood = moodList;
    const tagList = parseList(tags);
    if (tagList.length) propertySet.tags = tagList;
    const linkedList = parseList(linkedPostIds);
    if (linkedList.length) propertySet.linkedPostIds = linkedList;
    if (coverKey.trim()) propertySet.coverImageKey = coverKey.trim();
    const remoteObjectList = remoteObjects
      .split(/\n+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (!remoteObjectList.length) {
      setError(t("review.error-remote-objects"));
      return;
    }
    startTransition(async () => {
      try {
        const input = {
          title: title.trim(),
          content,
          typeId: context.type.id,
          remoteObject: remoteObjectList,
          propertySet,
          ...(review
            ? {
                tags: review.post.tags ?? undefined,
                language: review.post.language ?? undefined,
                parentId: review.post.parentId ?? undefined,
              }
            : { language: "en" }),
        };
        if (review) {
          await executeMutation("blog/update-review", { id: review.post.id, input });
        } else {
          await executeMutation("blog/create-review", { input });
        }
        revalidatePageData([
          makeCacheKey("reviewContext", { remoteObject: keyRemoteObject(bucket, keyPath) }),
          makeCacheKey("keyDetail", { bucket, keyPath }),
        ]);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t("review.error-save"));
      }
    });
  };

  const handleDelete = () => {
    if (!review || isPending) return;
    if (!window.confirm(t("review.confirm-delete"))) return;
    startTransition(async () => {
      try {
        await executeMutation("blog/delete-review", { id: review.post.id });
        revalidatePageData([
          makeCacheKey("reviewContext", { remoteObject: keyRemoteObject(bucket, keyPath) }),
          makeCacheKey("keyDetail", { bucket, keyPath }),
        ]);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t("review.error-delete"));
      }
    });
  };

  return (
    <Dialog open onOpenChange={(open: boolean) => !open && onClose()}>
      <DialogHeader>
        <DialogTitle>{review ? t("review.edit-title") : t("review.create-title")}</DialogTitle>
      </DialogHeader>
      <DialogBody>
        <Form id="review-form" onSubmit={handleSubmit}>
          <div className={styles.fields}>
            <FormField name="title">
              <FormLabel>{t("review.title")}</FormLabel>
              <FormItem>
                <Input
                  value={title}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setTitle(e.currentTarget.value)
                  }
                  required
                />
              </FormItem>
            </FormField>
            <FormField name="content">
              <FormLabel>{t("review.content")}</FormLabel>
              <FormItem>
                <TextArea
                  value={content}
                  rows={8}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setContent(e.currentTarget.value)
                  }
                />
              </FormItem>
            </FormField>
            <FormField name="rating">
              <FormLabel>{t("review.rating")}</FormLabel>
              <FormItem>
                <Input
                  type="number"
                  value={rating}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setRating(e.currentTarget.value)
                  }
                  required
                />
              </FormItem>
            </FormField>
            <FormField name="ratingMax">
              <FormLabel>{t("review.rating-max")}</FormLabel>
              <FormItem>
                <Input
                  type="number"
                  value={ratingMax}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setRatingMax(e.currentTarget.value)
                  }
                />
              </FormItem>
            </FormField>
            <FormField name="listenCount">
              <FormLabel>{t("review.listen-count")}</FormLabel>
              <FormItem>
                <Input
                  type="number"
                  value={listenCount}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setListenCount(e.currentTarget.value)
                  }
                />
              </FormItem>
            </FormField>
            <FormField name="mood">
              <FormLabel>{t("review.mood")}</FormLabel>
              <FormItem>
                <Input
                  value={mood}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setMood(e.currentTarget.value)
                  }
                />
              </FormItem>
            </FormField>
            <FormField name="tags">
              <FormLabel>{t("review.tags")}</FormLabel>
              <FormItem>
                <Input
                  value={tags}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setTags(e.currentTarget.value)
                  }
                />
              </FormItem>
            </FormField>
            <FormField name="linkedPostIds">
              <FormLabel>{t("review.linked")}</FormLabel>
              <FormItem>
                <Input
                  value={linkedPostIds}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setLinkedPostIds(e.currentTarget.value)
                  }
                />
              </FormItem>
            </FormField>
            <FormField name="year">
              <FormLabel>{t("review.year")}</FormLabel>
              <FormItem>
                <Input
                  type="number"
                  value={year}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setYear(e.currentTarget.value)
                  }
                />
              </FormItem>
            </FormField>
            <FormField name="format">
              <FormLabel>{t("review.format")}</FormLabel>
              <FormItem>
                <Input
                  value={format}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormat(e.currentTarget.value)
                  }
                />
              </FormItem>
            </FormField>
            <FormField name="remoteObjects">
              <FormLabel>{t("review.remote-objects")}</FormLabel>
              <FormItem>
                <TextArea
                  value={remoteObjects}
                  rows={4}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setRemoteObjects(e.currentTarget.value)
                  }
                />
              </FormItem>
            </FormField>
            <FormField name="cover">
              <FormLabel>{t("review.cover")}</FormLabel>
              <FormItem>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={handleCoverChange}
                  disabled={uploading}
                />
              </FormItem>
            </FormField>
            {coverKey ? <ReviewCover coverKey={coverKey} alt={title || t("review.cover")} /> : null}
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </Form>
      </DialogBody>
      <DialogFooter>
        {review ? (
          <Button type="button" variant="destructive" onClick={handleDelete} disabled={isPending}>
            {t("review.delete")}
          </Button>
        ) : null}
        <Button type="button" variant="secondary" onClick={onClose} disabled={isPending}>
          {t("review.cancel")}
        </Button>
        <Button
          type="submit"
          form="review-form"
          disabled={isPending || uploading}
          className={styles.submit}
        >
          {isPending ? t("review.saving") : t("review.save")}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};

export default ReviewDialog;
