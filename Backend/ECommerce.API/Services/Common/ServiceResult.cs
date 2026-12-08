namespace ECommerce.API.Services.Common;

public enum ServiceStatus
{
    Ok,
    Created,
    NoContent,
    BadRequest,
    Unauthorized,
    Forbidden,
    NotFound,
    Conflict,
    InternalError
}

public sealed class ServiceResult<T>
{
    public ServiceStatus Status { get; }
    public T? Data { get; }
    public string? ErrorMessage { get; }

    private ServiceResult(ServiceStatus status, T? data, string? errorMessage)
    {
        Status = status;
        Data = data;
        ErrorMessage = errorMessage;
    }

    public static ServiceResult<T> Ok(T data) => new(ServiceStatus.Ok, data, null);
    public static ServiceResult<T> Created(T data) => new(ServiceStatus.Created, data, null);
    public static ServiceResult<T> NoContent() => new(ServiceStatus.NoContent, default, null);
    public static ServiceResult<T> BadRequest(string errorMessage) => new(ServiceStatus.BadRequest, default, errorMessage);
    public static ServiceResult<T> Unauthorized(string errorMessage) => new(ServiceStatus.Unauthorized, default, errorMessage);
    public static ServiceResult<T> Forbidden(string errorMessage) => new(ServiceStatus.Forbidden, default, errorMessage);
    public static ServiceResult<T> NotFound(string errorMessage) => new(ServiceStatus.NotFound, default, errorMessage);
    public static ServiceResult<T> Conflict(string errorMessage) => new(ServiceStatus.Conflict, default, errorMessage);
    public static ServiceResult<T> InternalError(string errorMessage) => new(ServiceStatus.InternalError, default, errorMessage);
}
