package hackerschool.website.content.dto;

/**
 * Where an uploaded image is served; put it in Markdown as {@code ![description](url)}.
 */
public record ContentImageResponse(String url) {
}
