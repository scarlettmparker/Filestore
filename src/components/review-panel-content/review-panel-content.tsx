import { useState } from "react";
import { usePageData } from "@sun/ssr/react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle } from "@sun/components";
import type { Translator } from "@sun/i18n";
import type { BlogDetail, ReviewContext } from "~/generated/graphql";
import ReviewDialog from "~/components/review-dialog";
import ReviewCover from "~/components/review-cover";
import { listValue, numberValue, ratingStars, reviewValues, stringValue } from "~/utils/review";
import styles from "./review-panel-content.module.css";

type ReviewPanelContentProps = {
  /**
   * Bucket holding the selected key.
   */
  bucket: string;
  /**
   * Selected key path.
   */
  keyPath: string;
  /**
   * Canonical remote object for the key.
   */
  remoteObject: string;
  /**
   * i18n translation function.
   */
  t: Translator;
};

/**
 * Lists reviews for a key and opens the review editor.
 */
const ReviewPanelContent = (props: ReviewPanelContentProps) => {
  const { bucket, keyPath, remoteObject, t } = props;
  const { data: context } = usePageData<ReviewContext | null>("reviewContext", "reviewContext", {
    remoteObject,
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState<BlogDetail | null>(null);

  if (!context) {
    return null;
  }

  const openCreate = () => {
    setSelectedReview(null);
    setDialogOpen(true);
  };

  const openEdit = (review: BlogDetail) => {
    setSelectedReview(review);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setSelectedReview(null);
  };

  return (
    <>
      <Card>
        <CardHeader className={styles.header}>
          <CardTitle>{t("review.title")}</CardTitle>
          <Button onClick={openCreate}>{t("review.write")}</Button>
        </CardHeader>
        <CardBody>
          {context.reviews.length === 0 ? (
            <p className={styles.empty}>{t("review.empty")}</p>
          ) : (
            <div className={styles.list}>
              {context.reviews.map((review) => {
                const values = reviewValues(review);
                const rating = numberValue(values, "rating");
                const ratingMax = numberValue(values, "ratingMax");
                const coverKey = stringValue(values, "coverImageKey");
                const mood = listValue(values, "mood");
                const tags = listValue(values, "tags");
                return (
                  <div key={review.post.id} className={styles.item}>
                    <div className={styles.item_header}>
                      <span className={styles.item_title}>{review.post.title}</span>
                      <Button variant="secondary" onClick={() => openEdit(review)}>
                        {t("review.edit")}
                      </Button>
                    </div>
                    {rating != null ? (
                      <p className={styles.rating}>
                        {`${ratingStars(rating, ratingMax)} ${rating}/${ratingMax ?? 100}`}
                      </p>
                    ) : null}
                    {mood || tags ? (
                      <div className={styles.badges}>
                        {mood
                          ? mood.split(",").map((value) => (
                              <Badge key={`mood-${value}`} variant="secondary">
                                {value.trim()}
                              </Badge>
                            ))
                          : null}
                        {tags
                          ? tags.split(",").map((value) => (
                              <Badge key={`tag-${value}`} variant="secondary">
                                {value.trim()}
                              </Badge>
                            ))
                          : null}
                      </div>
                    ) : null}
                    {coverKey ? <ReviewCover coverKey={coverKey} alt={review.post.title} /> : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>
      {dialogOpen ? (
        <ReviewDialog
          key={selectedReview?.post.id ?? "new"}
          bucket={bucket}
          keyPath={keyPath}
          remoteObject={remoteObject}
          context={context}
          review={selectedReview}
          t={t}
          onClose={closeDialog}
        />
      ) : null}
    </>
  );
};

export default ReviewPanelContent;
