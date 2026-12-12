import { useState } from 'react';
import { community } from './community-api';
import { useCommunity, useLiveResource } from './CommunityContext';
import { VacancyCard } from './Catalog';
import { Link } from './router';
import { Empty, ErrorPanel, Intro, Pager, Skeleton } from './ui';

export function FavoritesPage({ onOpen }: { onOpen: (id: string) => void }) {
  const [page, setPage] = useState(1);
  const { favorites, favoritesReady } = useCommunity();
  const result = useLiveResource(
    (signal) => community.favorites(page, signal),
    [page, [...favorites].sort().join(',')],
  );
  return (
    <>
      <Intro eyebrow="Отложить, чтобы выбрать" title="Избранные вакансии">
        Сохранённые предложения всегда под рукой. Закрытые вакансии остаются в списке, пока вы сами
        их не уберёте.
      </Intro>
      {result.loading ? (
        <Skeleton />
      ) : result.error ? (
        <ErrorPanel error={result.error} retry={result.retry} />
      ) : (
        result.data && (
          <>
            {!result.data.meta.total ? (
              <div className="panel">
                <Empty
                  title="Здесь будут ваши находки"
                  icon="heart"
                  action={
                    <Link className="button button-primary" to="/vacancies">
                      Посмотреть вакансии
                    </Link>
                  }
                >
                  Нажмите на сердечко в карточке, чтобы вернуться к предложению позже.
                </Empty>
              </div>
            ) : (
              <div className="community-cards">
                {result.data.items
                  .filter((v) => !favoritesReady || favorites.has(v.id))
                  .map((v) => (
                    <VacancyCard key={v.id} vacancy={v} onOpen={() => onOpen(v.id)} />
                  ))}
              </div>
            )}
            {page > result.data.meta.pages && page > 1 ? (
              <button className="button button-ghost" onClick={() => setPage((p) => p - 1)}>
                На предыдущую страницу
              </button>
            ) : (
              <Pager page={page} pages={result.data.meta.pages} onChange={setPage} />
            )}
          </>
        )
      )}
    </>
  );
}
