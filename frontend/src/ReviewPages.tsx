import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from './auth';
import { community } from './community-api';
import type { Review } from './community-api';
import { useLiveResource } from './CommunityContext';
import { date, errorMessage } from './utils';
import {
  Alert,
  Badge,
  Button,
  Empty,
  ErrorPanel,
  Intro,
  Modal,
  Pager,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from './ui';

export function ReviewList({ items }: { items: Review[] }) {
  return (
    <div className="review-list">
      {items.map((r) => (
        <article className="review-card" key={r.id}>
          <div className="spread">
            <strong>{r.author.displayName}</strong>
            <span className="rating-stars" aria-label={`${r.rating} из 5`}>
              {'★'.repeat(r.rating)}
              {'☆'.repeat(5 - r.rating)}
            </span>
          </div>
          <p>{r.comment || 'Без комментария'}</p>
          <small className="muted">
            {date(r.createdAt)} · {r.target.displayName}
          </small>
        </article>
      ))}
    </div>
  );
}
export function ReviewsPage({
  companyId,
  candidateId,
  embedded = false,
}: {
  companyId?: string;
  candidateId?: string;
  embedded?: boolean;
}) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const path = companyId
    ? `/companies/${encodeURIComponent(companyId)}/reviews`
    : candidateId
      ? `/candidates/${encodeURIComponent(candidateId)}/reviews`
      : user?.role === 'EMPLOYER'
        ? '/companies/me/reviews'
        : '/candidates/me/reviews';
  const result = useLiveResource((signal) => community.reviews(path, page, signal), [path, page]);
  return (
    <>
      {!embedded && (
        <Intro eyebrow="Опыт работы" title="Отзывы">
          Оценки после завершённых подработок. Свой отзыв можно оставить в карточке завершённого
          отклика.
        </Intro>
      )}
      {result.loading ? (
        <Skeleton count={1} />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        result.data && (
          <section className={embedded ? 'company-reviews' : 'panel'}>
            <div className="rating-summary">
              <strong>
                {result.data.summary.averageRating?.toFixed(1) || '—'} <span>/ 5</span>
              </strong>
              <div>
                <h2>
                  {companyId || user?.role === 'EMPLOYER'
                    ? 'Отзывы о компании'
                    : 'Отзывы о соискателе'}
                </h2>
                <p>{result.data.summary.count} оценок после работы</p>
              </div>
            </div>
            {!result.data.meta.total ? (
              <Empty title="Пока нет отзывов" icon="star">
                Оценки появятся после завершения работы и публикации отзыва.
              </Empty>
            ) : (
              <ReviewList items={result.data.items} />
            )}
            <Pager page={page} pages={result.data.meta.pages} onChange={setPage} />
          </section>
        )
      )}
    </>
  );
}
export function ApplicationReviews({
  applicationId,
  canReview,
  onChanged,
}: {
  applicationId: string;
  canReview: boolean;
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const result = useLiveResource(
    (signal) => community.applicationReviews(applicationId, signal),
    [applicationId],
  );
  const [rating, setRating] = useState('5'),
    [comment, setComment] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const mine = result.data?.items.some((r) => r.author.id === user?.id);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await community.review(applicationId, Number(rating), comment);
      result.retry();
      onChanged();
      toast('Спасибо! Отзыв опубликован.');
    } catch (e) {
      setError(errorMessage(e));
      result.retry();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="application-reviews">
      <h3>Отзывы по работе</h3>
      {result.loading ? (
        <Skeleton count={1} />
      ) : result.error && !result.data ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        result.data && (
          <>
            <ReviewList items={result.data.items} />
            {mine ? (
              <Badge tone="match">Ваш отзыв опубликован</Badge>
            ) : canReview && user?.role !== 'ADMIN' ? (
              <form className="panel form-stack" onSubmit={save}>
                <h3>
                  {user?.role === 'CANDIDATE'
                    ? 'Как прошла работа в компании?'
                    : 'Как прошла работа с соискателем?'}
                </h3>
                <Select label="Оценка" value={rating} onChange={(e) => setRating(e.target.value)}>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option value={n} key={n}>
                      {n} из 5
                    </option>
                  ))}
                </Select>
                <Textarea
                  label="Ваш опыт (необязательно)"
                  minLength={comment ? 3 : undefined}
                  maxLength={2000}
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
                <p className="community-note">
                  Отзыв будет опубликован. По одному отклику каждая сторона оставляет одну оценку.
                </p>
                {error && <Alert>{error}</Alert>}
                <Button type="submit" busy={busy}>
                  Опубликовать отзыв
                </Button>
              </form>
            ) : (
              !result.data.items.length && (
                <p className="muted">Отзывы доступны после завершения работы работодателем.</p>
              )
            )}
          </>
        )
      )}
    </section>
  );
}
export function CompanyReviewsDialog({ id, onClose }: { id: string; onClose: () => void }) {
  return (
    <Modal title="Отзывы о работодателе" onClose={onClose}>
      <div className="modal-body">
        <ReviewsPage key={id} companyId={id} embedded />
      </div>
    </Modal>
  );
}
