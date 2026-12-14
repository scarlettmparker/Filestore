import { Card, CardBody, CardHeader, Skeleton } from "@sun/components";
import styles from "./review-panel-skeleton.module.css";

/**
 * Skeleton for the review panel.
 */
const ReviewPanelSkeleton = () => (
  <Card>
    <CardHeader>
      <Skeleton className={styles.title} />
    </CardHeader>
    <CardBody>
      <div className={styles.rows}>
        <Skeleton className={styles.row} />
        <Skeleton className={styles.row} />
      </div>
    </CardBody>
  </Card>
);

export default ReviewPanelSkeleton;
