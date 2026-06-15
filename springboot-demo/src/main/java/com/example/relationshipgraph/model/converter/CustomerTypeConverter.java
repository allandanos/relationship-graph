package com.example.relationshipgraph.model.converter;

import com.example.relationshipgraph.model.enums.CustomerType;

import javax.persistence.AttributeConverter;
import javax.persistence.Converter;

/**
 * Tolerant converter for CustomerType. Dev/legacy data may contain strings
 * that don't match any enum constant; @Enumerated(EnumType.STRING) throws
 * IllegalArgumentException on those rows and aborts the whole query.
 * Returning null lets the row load; callers fall back via firstName/commercialName.
 */
@Converter
public class CustomerTypeConverter implements AttributeConverter<CustomerType, String> {

    @Override
    public String convertToDatabaseColumn(CustomerType attribute) {
        return attribute == null ? null : attribute.name();
    }

    @Override
    public CustomerType convertToEntityAttribute(String dbData) {
        if (dbData == null || dbData.isEmpty()) {
            return null;
        }
        try {
            return CustomerType.valueOf(dbData);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
