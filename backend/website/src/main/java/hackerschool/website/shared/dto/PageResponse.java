package hackerschool.website.shared.dto;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.function.Function;

/**
 * Stable JSON shape for paged lists (Spring's {@link Page} is not meant to be serialized directly).
 */
public record PageResponse<T>(
		List<T> content,
		int page,
		int size,
		long totalElements,
		int totalPages) {

	public static <E, T> PageResponse<T> from(Page<E> page, Function<List<E>, List<T>> mapper) {
		return new PageResponse<>(mapper.apply(page.getContent()), page.getNumber(), page.getSize(),
				page.getTotalElements(), page.getTotalPages());
	}
}
